import {
  kindForPath,
  languageForPath,
  type BranchComparison,
  type CommitDetail,
  type CommitSummary,
  type FileContent,
  type FileDiff,
  type Page,
  type RefInfo,
  type RepoDetail,
  type RepoSummary,
  type TreeEntry,
  type VersionSpec,
} from '@pocket/shared';
import { CACHE_POLICIES, type CacheFactory } from '../../core/cache-policy';
import { mapLimit } from '../../core/collections';
import { NotFoundError, ValidationError } from '../../core/errors';
import type { WebLinks } from '../../core/http/web-links';
import { discardBody, looksBinary, readCapped } from '../../core/stream-utils';
import { shortRefName } from '../../core/mapping';
import type { GitDiffService } from './git-diff.service';
import type { GitGateway } from './git.gateway';
import {
  applyBranchStat,
  findChange,
  mapFileChanges,
  mapCommit,
  mapRef,
  mapRepo,
  mapTreeEntry,
  sortTree,
  toDiffInput,
} from './git.mapper';
import type { RawChangeList } from './raw-types';

/** Largest text file returned inline; bigger files are truncated and offered as a download. */
export const MAX_INLINE_FILE_BYTES = 512 * 1024;
const MAX_CHANGES = 1000;
const STATS_CONCURRENCY = 6;

/** "/a//b/" → "/a/b". Always rooted, never trailing slash (except the root itself). */
export function normalizeGitPath(path: string): string {
  const cleaned = `/${path}`.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/$/, '');
  return cleaned || '/';
}

export class GitService {
  private readonly repoCache;

  constructor(
    private readonly gateway: GitGateway,
    private readonly links: WebLinks,
    private readonly diffs: GitDiffService,
    caches: CacheFactory,
  ) {
    this.repoCache = caches.create<RepoSummary[]>(CACHE_POLICIES.repositories);
  }

  // --- repositories ---------------------------------------------------------------------------

  listRepos(project: string): Promise<RepoSummary[]> {
    return this.repoCache.getOrLoad(project, async () =>
      (await this.gateway.listRepos(project))
        .map((raw) => mapRepo(raw, project, this.links))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    );
  }

  async getRepo(project: string, repo: string): Promise<RepoDetail> {
    const raw = await this.gateway.getRepo(project, repo);
    return {
      ...mapRepo(raw, project, this.links),
      project: raw.project,
      remoteUrl: raw.remoteUrl ?? '',
      sshUrl: raw.sshUrl,
    };
  }

  private async defaultBranchOf(project: string, repo: string): Promise<string | undefined> {
    const repos = await this.listRepos(project);
    const match = repos.find((r) => r.id === repo || r.name.toLowerCase() === repo.toLowerCase());
    return match?.defaultBranch;
  }

  private async defaultVersion(project: string, repo: string): Promise<VersionSpec | undefined> {
    const branch = await this.defaultBranchOf(project, repo);
    return branch ? { type: 'branch', value: branch } : undefined;
  }

  // --- refs -------------------------------------------------------------------------------------

  async listRefs(
    project: string,
    repo: string,
    options: { kind: 'heads' | 'tags'; q?: string; withStats: boolean },
  ): Promise<RefInfo[]> {
    const defaultBranch =
      options.kind === 'heads' ? await this.defaultBranchOf(project, repo) : undefined;
    const limit = options.withStats ? 25 : 100;
    const raw = await this.gateway.listRefs(project, repo, {
      filter: `${options.kind}/`,
      contains: options.q,
      top: limit,
    });
    // A long alphabetical list can push the default branch off the first page.
    if (
      defaultBranch &&
      !options.q &&
      !raw.some((ref) => shortRefName(ref.name) === defaultBranch)
    ) {
      const exact = await this.gateway.listRefs(project, repo, {
        filter: `heads/${defaultBranch}`,
        top: 5,
      });
      raw.push(...exact.filter((ref) => shortRefName(ref.name) === defaultBranch));
    }
    const refs = raw
      .map((ref) => mapRef(ref, defaultBranch))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name));

    if (!options.withStats || options.kind !== 'heads') return refs;
    return mapLimit(refs, STATS_CONCURRENCY, async (ref) => {
      try {
        const stat = await this.gateway.getBranchStat(project, repo, ref.name);
        return stat ? applyBranchStat(ref, stat) : ref;
      } catch {
        return ref; // A failed stat call should not hide the branch.
      }
    });
  }

  // --- files ------------------------------------------------------------------------------------

  async listTree(
    project: string,
    repo: string,
    path: string,
    version?: VersionSpec,
  ): Promise<TreeEntry[]> {
    const scope = normalizeGitPath(path);
    const items = await this.gateway.listItems(project, repo, scope, version);
    const entries = items.filter((item) => normalizeGitPath(item.path) !== scope).map(mapTreeEntry);
    return sortTree(entries);
  }

  async getFile(
    project: string,
    repo: string,
    path: string,
    version?: VersionSpec,
  ): Promise<FileContent> {
    const filePath = normalizeGitPath(path);
    const name = filePath.split('/').pop() ?? filePath;
    const [meta, response] = await Promise.all([
      this.gateway.getItem(project, repo, filePath, version),
      this.gateway.openItemContent(project, repo, filePath, version),
    ]);
    if (meta.isFolder || meta.gitObjectType === 'tree') {
      await discardBody(response);
      throw new ValidationError(`${filePath} is a folder, not a file.`);
    }

    const size = Number(response.headers.get('content-length')) || 0;
    const base = {
      path: filePath,
      name,
      size,
      objectId: meta.objectId,
      commitId: meta.commitId,
      rawUrl: this.rawUrl(repo, filePath, version),
      webUrl: `${this.links.repo(project, repo)}?path=${encodeURIComponent(filePath)}`,
    };

    const declared = kindForPath(filePath);
    if (declared === 'image') {
      await discardBody(response);
      return { ...base, kind: 'image', truncated: false };
    }

    const { bytes, truncated } = await readCapped(response, MAX_INLINE_FILE_BYTES);
    if (looksBinary(bytes))
      return { ...base, size: size || bytes.byteLength, kind: 'binary', truncated: false };

    return {
      ...base,
      size: size || bytes.byteLength,
      kind: declared,
      language: languageForPath(filePath),
      content: bytes.toString('utf8'),
      truncated,
    };
  }

  /** Streaming download of a file at a version. The caller pipes the Response to the client. */
  openRaw(project: string, repo: string, path: string, version?: VersionSpec): Promise<Response> {
    return this.gateway.openItemContent(project, repo, normalizeGitPath(path), version);
  }

  private rawUrl(repo: string, path: string, version?: VersionSpec): string {
    const params = new URLSearchParams({ path });
    if (version?.value) {
      params.set('version', version.value);
      params.set('versionType', version.type);
    }
    return `/api/repos/${encodeURIComponent(repo)}/raw?${params}`;
  }

  // --- commits ----------------------------------------------------------------------------------

  async listCommits(
    project: string,
    repo: string,
    options: {
      version?: VersionSpec;
      path?: string;
      author?: string;
      limit: number;
      offset: number;
    },
  ): Promise<Page<CommitSummary>> {
    // Without an explicit version ADO lists commits from every branch, so pin the default branch.
    const version = options.version ?? (await this.defaultVersion(project, repo));
    const raw = await this.gateway.listCommits(project, repo, {
      version,
      path: options.path ? normalizeGitPath(options.path) : undefined,
      author: options.author,
      top: options.limit + 1,
      skip: options.offset,
    });
    const hasMore = raw.length > options.limit;
    return {
      items: raw
        .slice(0, options.limit)
        .map((commit) => mapCommit(commit, repo, project, this.links)),
      hasMore,
      nextOffset: hasMore ? options.offset + options.limit : undefined,
    };
  }

  async getCommit(project: string, repo: string, commitId: string): Promise<CommitDetail> {
    const [commit, changes] = await Promise.all([
      this.gateway.getCommit(project, repo, commitId),
      this.gateway.getCommitChanges(project, repo, commitId, MAX_CHANGES),
    ]);
    return {
      ...mapCommit(commit, repo, project, this.links),
      changes: mapFileChanges(changes.changes ?? []),
      changesTruncated: changes.allChangesIncluded === false,
    };
  }

  async getCommitFileDiff(
    project: string,
    repo: string,
    commitId: string,
    path: string,
  ): Promise<FileDiff> {
    const changes = await this.gateway.getCommitChanges(project, repo, commitId, MAX_CHANGES);
    return this.diffFromChanges(project, repo, changes, path);
  }

  // --- compare ----------------------------------------------------------------------------------

  async compare(
    project: string,
    repo: string,
    base: VersionSpec,
    target: VersionSpec,
  ): Promise<BranchComparison> {
    const result = await this.gateway.compare(project, repo, base, target, MAX_CHANGES);
    return {
      base: base.value,
      target: target.value,
      aheadCount: result.aheadCount ?? 0,
      behindCount: result.behindCount ?? 0,
      changes: mapFileChanges(result.changes ?? []),
      changesTruncated: result.allChangesIncluded === false,
    };
  }

  async getCompareFileDiff(
    project: string,
    repo: string,
    base: VersionSpec,
    target: VersionSpec,
    path: string,
  ): Promise<FileDiff> {
    const changes = await this.gateway.compare(project, repo, base, target, MAX_CHANGES);
    return this.diffFromChanges(project, repo, changes, path);
  }

  /** Shared by commit and compare views: find the change for `path` and diff its blobs. */
  private async diffFromChanges(
    project: string,
    repo: string,
    changes: RawChangeList,
    path: string,
  ): Promise<FileDiff> {
    const wanted = normalizeGitPath(path);
    const found = findChange(changes.changes ?? [], (p) => normalizeGitPath(p) === wanted);
    if (!found) throw new NotFoundError(`${wanted} is not part of these changes.`);
    return this.diffs.diff(project, repo, toDiffInput(found.change, found.path));
  }
}
