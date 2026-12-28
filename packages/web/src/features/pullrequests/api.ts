import { useQuery, type QueryClient } from '@tanstack/react-query';
import type {
  CommitSummary,
  FileDiff,
  Page,
  PolicyEvaluation,
  PullRequestChanges,
  PullRequestDetail,
  PullRequestIteration,
  PullRequestListQuery,
  PullRequestSummary,
  PullRequestThread,
  RepoSummary,
} from '@pocket/shared';
import { api } from '@/api/client';
import { useOffsetList } from '@/api/pagination';
import { hasPendingPolicies } from './model/policies';
import { PAGE_SIZE } from './model/filters';

/** The one place that names pull request query keys, so invalidation cannot drift from the hooks. */
export const prKeys = {
  all: ['pullrequests'] as const,
  lists: ['pullrequests', 'list'] as const,
  list: (query: PullRequestListQuery) => ['pullrequests', 'list', query] as const,
  repos: ['pullrequests', 'repo-filter'] as const,
  scope: (id: number) => ['pullrequests', id] as const,
  detail: (id: number) => ['pullrequests', id, 'detail'] as const,
  threads: (id: number) => ['pullrequests', id, 'threads'] as const,
  policies: (id: number) => ['pullrequests', id, 'policies'] as const,
  iterations: (id: number) => ['pullrequests', id, 'iterations'] as const,
  changes: (id: number, iteration?: number) =>
    ['pullrequests', id, 'changes', iteration ?? 'latest'] as const,
  diff: (id: number, path: string, iteration?: number) =>
    ['pullrequests', id, 'diff', iteration ?? 'latest', path] as const,
  commits: (id: number) => ['pullrequests', id, 'commits'] as const,
};

const POLICY_POLL_MS = 15_000;
const REPOS_STALE_MS = 5 * 60_000;
const DIFF_STALE_MS = 5 * 60_000;

const base = (id: number): string => `/api/pullrequests/${id}`;
const validId = (id: number): boolean => Number.isInteger(id) && id > 0;

// --- lists ----------------------------------------------------------------------------------

/** Infinite list of pull requests for a server query. Also used by other features (search, repos). */
export function usePullRequestList(
  query: PullRequestListQuery,
  options: { enabled?: boolean } = {},
) {
  return useOffsetList<PullRequestSummary>({
    queryKey: prKeys.list(query),
    enabled: options.enabled,
    fetchPage: (offset, signal) =>
      api.get<Page<PullRequestSummary>>(
        '/api/pullrequests',
        { ...query, limit: query.limit ?? PAGE_SIZE, offset },
        signal,
      ),
  });
}

/** Repositories for the filter sheet. Own key: the repos feature may cache a different shape. */
export function useRepoFilterOptions(enabled = true) {
  return useQuery({
    queryKey: prKeys.repos,
    queryFn: ({ signal }) => api.get<RepoSummary[]>('/api/repos', undefined, signal),
    staleTime: REPOS_STALE_MS,
    enabled,
  });
}

// --- one pull request -----------------------------------------------------------------------

export function usePullRequest(id: number) {
  return useQuery({
    queryKey: prKeys.detail(id),
    queryFn: ({ signal }) => api.get<PullRequestDetail>(base(id), undefined, signal),
    enabled: validId(id),
  });
}

export function useThreads(id: number, enabled = true) {
  return useQuery({
    queryKey: prKeys.threads(id),
    queryFn: ({ signal }) => api.get<PullRequestThread[]>(`${base(id)}/threads`, undefined, signal),
    enabled: enabled && validId(id),
  });
}

/** Checks change on their own while builds run, so poll until nothing is pending. */
export function usePolicies(id: number, enabled = true) {
  return useQuery({
    queryKey: prKeys.policies(id),
    queryFn: ({ signal }) => api.get<PolicyEvaluation[]>(`${base(id)}/policies`, undefined, signal),
    enabled: enabled && validId(id),
    refetchInterval: (query) => (hasPendingPolicies(query.state.data) ? POLICY_POLL_MS : false),
  });
}

export function useIterations(id: number, enabled = true) {
  return useQuery({
    queryKey: prKeys.iterations(id),
    queryFn: ({ signal }) =>
      api.get<PullRequestIteration[]>(`${base(id)}/iterations`, undefined, signal),
    enabled: enabled && validId(id),
  });
}

/** `iteration` undefined means "all changes": the server resolves the latest iteration. */
export function useChanges(id: number, iteration?: number, enabled = true) {
  return useQuery({
    queryKey: prKeys.changes(id, iteration),
    queryFn: ({ signal }) =>
      api.get<PullRequestChanges>(`${base(id)}/changes`, { iteration }, signal),
    enabled: enabled && validId(id),
  });
}

export function useCommits(id: number, enabled = true) {
  return useQuery({
    queryKey: prKeys.commits(id),
    queryFn: ({ signal }) => api.get<CommitSummary[]>(`${base(id)}/commits`, undefined, signal),
    enabled: enabled && validId(id),
  });
}

export const fetchDiff = (
  id: number,
  path: string,
  iteration: number | undefined,
  signal?: AbortSignal,
) => api.get<FileDiff>(`${base(id)}/diff`, { path, iteration }, signal);

export function useFileDiff(id: number, path: string | undefined, iteration?: number) {
  return useQuery({
    queryKey: prKeys.diff(id, path ?? '', iteration),
    queryFn: ({ signal }) => fetchDiff(id, path ?? '', iteration, signal),
    enabled: validId(id) && Boolean(path),
    staleTime: DIFF_STALE_MS,
  });
}

/** Warm the cache for the next file so previous/next feels instant. Failures are ignored on purpose. */
export function prefetchDiff(
  client: QueryClient,
  id: number,
  path: string,
  iteration?: number,
): void {
  void client.prefetchQuery({
    queryKey: prKeys.diff(id, path, iteration),
    queryFn: ({ signal }) => fetchDiff(id, path, iteration, signal),
    staleTime: DIFF_STALE_MS,
  });
}

// --- cache updates --------------------------------------------------------------------------

/** After a change that returns the fresh pull request (vote, actions). */
export function applyDetail(client: QueryClient, detail: PullRequestDetail): void {
  client.setQueryData(prKeys.detail(detail.id), detail);
  void client.invalidateQueries({ queryKey: prKeys.lists });
}

/** Refresh everything on screen for one pull request (pull-to-refresh, after merging). */
export function refreshPullRequest(client: QueryClient, id: number): Promise<void> {
  return client.invalidateQueries({ queryKey: prKeys.scope(id) });
}
