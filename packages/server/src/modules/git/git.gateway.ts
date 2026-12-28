import type { VersionSpec } from '@pocket/shared';
import type { AdoEndpoints } from '../../core/http/ado-endpoints';
import type { AdoHttp, QueryValue } from '../../core/http/ado-http';
import type {
  RawBranchStat,
  RawChangeList,
  RawCommit,
  RawGitChange,
  RawGitItem,
  RawRef,
  RawRepository,
} from './raw-types';

interface Listing<T> {
  value: T[];
}

const enc = encodeURIComponent;
const COMMIT_CHANGES_PAGE = 500;

const VERSION_TYPE: Record<VersionSpec['type'], string> = {
  branch: 'branch',
  tag: 'tag',
  commit: 'commit',
};

/** Query parameters that select a branch, tag or commit; empty means the default branch. */
export function versionQuery(prefix: string, version?: VersionSpec): Record<string, QueryValue> {
  if (!version?.value) return {};
  return {
    [`${prefix}.version`]: version.value,
    [`${prefix}.versionType`]: VERSION_TYPE[version.type],
  };
}

export interface CommitSearch {
  version?: VersionSpec;
  path?: string;
  author?: string;
  top: number;
  skip: number;
}

/** Raw Azure DevOps Git calls. No mapping, no business rules. */
export class GitGateway {
  constructor(
    private readonly http: AdoHttp,
    private readonly endpoints: AdoEndpoints,
  ) {}

  private repoUrl(project: string, repo: string, path = ''): string {
    return this.endpoints.project(project, `_apis/git/repositories/${enc(repo)}/${path}`);
  }

  async listRepos(project: string): Promise<RawRepository[]> {
    const data = await this.http.json<Listing<RawRepository>>({
      url: this.endpoints.project(project, '_apis/git/repositories'),
    });
    return data.value;
  }

  getRepo(project: string, repo: string): Promise<RawRepository> {
    return this.http.json<RawRepository>({ url: this.repoUrl(project, repo) });
  }

  async listRefs(
    project: string,
    repo: string,
    options: { filter: string; contains?: string; top: number },
  ): Promise<RawRef[]> {
    const data = await this.http.json<Listing<RawRef>>({
      url: this.repoUrl(project, repo, 'refs'),
      query: {
        filter: options.filter,
        filterContains: options.contains || undefined,
        $top: options.top,
      },
    });
    return data.value;
  }

  /** Ahead/behind counts and tip commit for one branch (against the default branch). */
  async getBranchStat(
    project: string,
    repo: string,
    name: string,
  ): Promise<RawBranchStat | undefined> {
    const data = await this.http.json<RawBranchStat | undefined>({
      url: this.repoUrl(project, repo, 'stats/branches'),
      query: { name },
    });
    return data ?? undefined;
  }

  async listItems(
    project: string,
    repo: string,
    path: string,
    version?: VersionSpec,
  ): Promise<RawGitItem[]> {
    const data = await this.http.json<Listing<RawGitItem>>({
      url: this.repoUrl(project, repo, 'items'),
      query: {
        scopePath: path,
        recursionLevel: 'OneLevel',
        ...versionQuery('versionDescriptor', version),
      },
    });
    return data.value;
  }

  /** Metadata only (object id, commit id); the bytes come from openItemContent. */
  getItem(project: string, repo: string, path: string, version?: VersionSpec): Promise<RawGitItem> {
    return this.http.json<RawGitItem>({
      url: this.repoUrl(project, repo, 'items'),
      query: { path, $format: 'json', ...versionQuery('versionDescriptor', version) },
    });
  }

  openItemContent(
    project: string,
    repo: string,
    path: string,
    version?: VersionSpec,
  ): Promise<Response> {
    return this.http.raw({
      url: this.repoUrl(project, repo, 'items'),
      query: {
        path,
        $format: 'octetStream',
        download: true,
        ...versionQuery('versionDescriptor', version),
      },
      accept: 'application/octet-stream',
    });
  }

  openBlob(project: string, repo: string, objectId: string): Promise<Response> {
    return this.http.raw({
      url: this.repoUrl(project, repo, `blobs/${enc(objectId)}`),
      query: { $format: 'octetStream', download: true },
      accept: 'application/octet-stream',
    });
  }

  async listCommits(project: string, repo: string, search: CommitSearch): Promise<RawCommit[]> {
    const data = await this.http.json<Listing<RawCommit>>({
      url: this.repoUrl(project, repo, 'commits'),
      query: {
        ...versionQuery('searchCriteria.itemVersion', search.version),
        'searchCriteria.itemPath': search.path,
        'searchCriteria.author': search.author,
        'searchCriteria.$top': search.top,
        'searchCriteria.$skip': search.skip,
      },
    });
    return data.value;
  }

  getCommit(project: string, repo: string, commitId: string): Promise<RawCommit> {
    return this.http.json<RawCommit>({
      url: this.repoUrl(project, repo, `commits/${enc(commitId)}`),
    });
  }

  /**
   * The commit changes API takes `top`/`skip` (not `$top`, which it ignores) and reports the total in
   * `changeCounts`. Pages are fetched until `max` changes or all of them are collected.
   */
  async getCommitChanges(
    project: string,
    repo: string,
    commitId: string,
    max: number,
  ): Promise<RawChangeList> {
    const url = this.repoUrl(project, repo, `commits/${enc(commitId)}/changes`);
    const changes: RawGitChange[] = [];
    let total = Number.POSITIVE_INFINITY;

    while (changes.length < Math.min(total, max)) {
      const page = await this.http.json<RawChangeList>({
        url,
        query: { top: COMMIT_CHANGES_PAGE, skip: changes.length },
      });
      const received = page.changes ?? [];
      total = page.changeCounts
        ? Object.values(page.changeCounts).reduce((sum, n) => sum + n, 0)
        : changes.length + received.length;
      if (received.length === 0) break;
      changes.push(...received);
    }

    return { changes: changes.slice(0, max), allChangesIncluded: changes.length >= total };
  }

  /** Changes between two versions: what `target` adds on top of `base`. */
  compare(
    project: string,
    repo: string,
    base: VersionSpec,
    target: VersionSpec,
    top: number,
  ): Promise<RawChangeList> {
    return this.http.json<RawChangeList>({
      url: this.repoUrl(project, repo, 'diffs/commits'),
      query: {
        baseVersion: base.value,
        baseVersionType: VERSION_TYPE[base.type],
        targetVersion: target.value,
        targetVersionType: VERSION_TYPE[target.type],
        $top: top,
      },
    });
  }
}
