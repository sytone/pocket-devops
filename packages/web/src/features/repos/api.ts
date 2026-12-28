import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BranchComparison,
  CommitDetail,
  CommitSummary,
  FileContent,
  FileDiff,
  Page,
  RefInfo,
  RepoDetail,
  RepoSummary,
  TreeEntry,
} from '@pocket/shared';
import { api } from '@/api/client';
import { useOffsetList } from '@/api/pagination';
import { sortEntries } from './lib/paths';
import { apiBase } from './lib/urls';
import { refKey, toVersionParams, type RefSelection } from './lib/version';

/** Commits and trees addressed by an exact id never change, so they can be cached for a good while. */
const IMMUTABLE_STALE_MS = 5 * 60_000;
export const COMMIT_PAGE_SIZE = 30;

export type RefListKind = 'heads' | 'tags';

/** The one place that decides how repository queries are keyed, so invalidation stays predictable. */
export const repoKeys = {
  all: ['repos'] as const,
  list: () => [...repoKeys.all, 'list'] as const,
  repo: (repo: string) => [...repoKeys.all, 'repo', repo] as const,
  detail: (repo: string) => [...repoKeys.repo(repo), 'detail'] as const,
  refs: (repo: string, kind: RefListKind, q: string) =>
    [...repoKeys.repo(repo), 'refs', kind, q] as const,
  activity: (repo: string, branch: string) => [...repoKeys.repo(repo), 'activity', branch] as const,
  tree: (repo: string, ref: RefSelection | undefined, path: string) =>
    [...repoKeys.repo(repo), 'tree', refKey(ref), path] as const,
  file: (repo: string, ref: RefSelection | undefined, path: string) =>
    [...repoKeys.repo(repo), 'file', refKey(ref), path] as const,
  commits: (repo: string, ref: RefSelection | undefined, path: string) =>
    [...repoKeys.repo(repo), 'commits', refKey(ref), path] as const,
  commit: (repo: string, id: string) => [...repoKeys.repo(repo), 'commit', id] as const,
  commitDiff: (repo: string, id: string, path: string) =>
    [...repoKeys.commit(repo, id), 'diff', path] as const,
  compare: (repo: string, base: string, target: string) =>
    [...repoKeys.repo(repo), 'compare', base, target] as const,
  compareDiff: (repo: string, base: string, target: string, path: string) =>
    [...repoKeys.compare(repo, base, target), 'diff', path] as const,
};

export const useRepos = () =>
  useQuery({
    queryKey: repoKeys.list(),
    queryFn: ({ signal }) => api.get<RepoSummary[]>('/api/repos', undefined, signal),
  });

export const useRepo = (repo: string) =>
  useQuery({
    queryKey: repoKeys.detail(repo),
    queryFn: ({ signal }) => api.get<RepoDetail>(apiBase(repo), undefined, signal),
    staleTime: IMMUTABLE_STALE_MS,
  });

interface RefsOptions {
  repo: string;
  kind: RefListKind;
  q?: string;
  enabled?: boolean;
}

/** Branches or tags, filtered on the server (a repository can have far more than the server returns at once). */
export const useRefs = ({ repo, kind, q = '', enabled = true }: RefsOptions) =>
  useQuery({
    queryKey: repoKeys.refs(repo, kind, q),
    queryFn: ({ signal }) => api.get<RefInfo[]>(`${apiBase(repo)}/refs`, { kind, q }, signal),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

/** What a branch row shows beyond its name; every field is optional because ADO may not know it. */
export interface BranchActivity {
  aheadCount?: number;
  behindCount?: number;
  lastCommitMessage?: string;
  lastCommitAuthor?: string;
  lastCommitDate?: string;
  isLocked?: boolean;
}

async function fetchLatestCommit(
  repo: string,
  branch: string,
  signal: AbortSignal,
): Promise<BranchActivity> {
  const page = await api.get<Page<CommitSummary>>(
    `${apiBase(repo)}/commits`,
    { version: branch, versionType: 'branch', limit: 1 },
    signal,
  );
  const latest = page.items[0];
  return latest
    ? {
        lastCommitMessage: latest.title,
        lastCommitAuthor: latest.author.name,
        lastCommitDate: latest.author.date,
      }
    : {};
}

async function fetchBranchActivity(
  repo: string,
  branch: string,
  isDefault: boolean,
  signal: AbortSignal,
): Promise<BranchActivity> {
  if (!isDefault) {
    // Ahead/behind needs the slow stats call; ask for just this branch by name and pick the exact match.
    const matches = await api.get<RefInfo[]>(
      `${apiBase(repo)}/refs`,
      { kind: 'heads', q: branch, withStats: true },
      signal,
    );
    const exact = matches.find((ref) => ref.name === branch);
    if (exact) {
      return {
        aheadCount: exact.aheadCount,
        behindCount: exact.behindCount,
        lastCommitMessage: exact.lastCommitMessage,
        lastCommitAuthor: exact.lastCommitAuthor,
        lastCommitDate: exact.lastCommitDate,
        isLocked: exact.isLocked,
      };
    }
  }
  return fetchLatestCommit(repo, branch, signal);
}

interface ActivityOptions {
  repo: string;
  branch: string;
  isDefault: boolean;
  enabled: boolean;
}

/** Lazy per-branch details (ahead/behind, last commit); rows request it only once they scroll into view. */
export const useBranchActivity = ({ repo, branch, isDefault, enabled }: ActivityOptions) =>
  useQuery({
    queryKey: repoKeys.activity(repo, branch),
    queryFn: ({ signal }) => fetchBranchActivity(repo, branch, isDefault, signal),
    enabled,
    staleTime: IMMUTABLE_STALE_MS,
  });

interface TreeOptions {
  repo: string;
  ref?: RefSelection;
  path: string;
}

export const useTree = ({ repo, ref, path }: TreeOptions) =>
  useQuery({
    queryKey: repoKeys.tree(repo, ref, path),
    queryFn: ({ signal }) =>
      api.get<TreeEntry[]>(`${apiBase(repo)}/tree`, { path, ...toVersionParams(ref) }, signal),
    select: sortEntries,
  });

interface FileOptions extends TreeOptions {
  enabled?: boolean;
}

export const useFile = ({ repo, ref, path, enabled = true }: FileOptions) =>
  useQuery({
    queryKey: repoKeys.file(repo, ref, path),
    queryFn: ({ signal }) =>
      api.get<FileContent>(`${apiBase(repo)}/file`, { path, ...toVersionParams(ref) }, signal),
    enabled,
  });

interface CommitsOptions {
  repo: string;
  ref?: RefSelection;
  /** Only commits touching this path (file or folder); omit for the whole branch. */
  path?: string;
}

export function useCommits({ repo, ref, path }: CommitsOptions) {
  return useOffsetList<CommitSummary>({
    queryKey: repoKeys.commits(repo, ref, path ?? ''),
    fetchPage: (offset, signal) =>
      api.get<Page<CommitSummary>>(
        `${apiBase(repo)}/commits`,
        { ...toVersionParams(ref), path, limit: COMMIT_PAGE_SIZE, offset },
        signal,
      ),
  });
}

export const useCommit = (repo: string, commitId: string) =>
  useQuery({
    queryKey: repoKeys.commit(repo, commitId),
    queryFn: ({ signal }) =>
      api.get<CommitDetail>(
        `${apiBase(repo)}/commits/${encodeURIComponent(commitId)}`,
        undefined,
        signal,
      ),
    staleTime: IMMUTABLE_STALE_MS,
  });

export const useCommitDiff = (repo: string, commitId: string, path: string, enabled = true) =>
  useQuery({
    queryKey: repoKeys.commitDiff(repo, commitId, path),
    queryFn: ({ signal }) =>
      api.get<FileDiff>(
        `${apiBase(repo)}/commits/${encodeURIComponent(commitId)}/diff`,
        { path },
        signal,
      ),
    enabled,
    staleTime: IMMUTABLE_STALE_MS,
  });

export const useCompare = (repo: string, base: string, target: string, enabled = true) =>
  useQuery({
    queryKey: repoKeys.compare(repo, base, target),
    queryFn: ({ signal }) =>
      api.get<BranchComparison>(`${apiBase(repo)}/compare`, { base, target }, signal),
    enabled,
    staleTime: 60_000,
  });

export const useCompareDiff = (
  repo: string,
  base: string,
  target: string,
  path: string,
  enabled = true,
) =>
  useQuery({
    queryKey: repoKeys.compareDiff(repo, base, target, path),
    queryFn: ({ signal }) =>
      api.get<FileDiff>(`${apiBase(repo)}/compare/diff`, { base, target, path }, signal),
    enabled,
    staleTime: 60_000,
  });

/** Pull-to-refresh: refetch everything on screen for this repository. */
export function useRefreshRepo(repo: string): () => Promise<void> {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: repoKeys.repo(repo) });
}
