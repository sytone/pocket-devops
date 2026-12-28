import { withProjectScope } from '@/api/client';
import { formatRef, toVersionParams, type RefSelection } from './version';
import { normalizePath, ROOT } from './paths';

export type RepoTab = 'files' | 'commits' | 'branches' | 'tags';

export const REPO_TABS: readonly RepoTab[] = ['files', 'commits', 'branches', 'tags'];
export const DEFAULT_TAB: RepoTab = 'files';

export const parseTab = (value: string | null | undefined): RepoTab =>
  REPO_TABS.find((tab) => tab === value) ?? DEFAULT_TAB;

type Params = Record<string, string | undefined>;

/** Appends only the parameters that have a value, so URLs stay short and readable. */
function withQuery(path: string, params: Params): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

const repoBase = (repo: string): string => `/code/repos/${encodeURIComponent(repo)}`;

/** Server path of one repository's API; the repo may be a name or an id. */
export const apiBase = (repo: string): string => `/api/repos/${encodeURIComponent(repo)}`;

export interface RepoLinkOptions {
  tab?: RepoTab;
  ref?: RefSelection;
  path?: string;
}

/** Repository browser. The default tab, root path and default branch are left out of the URL. */
export function repoUrl(repo: string, { tab, ref, path }: RepoLinkOptions = {}): string {
  const normalized = path === undefined ? undefined : normalizePath(path);
  return withQuery(repoBase(repo), {
    tab: tab && tab !== DEFAULT_TAB ? tab : undefined,
    ref: formatRef(ref),
    path: normalized && normalized !== ROOT ? normalized : undefined,
  });
}

export function fileUrl(
  repo: string,
  path: string,
  options: { ref?: RefSelection; line?: number } = {},
): string {
  return withQuery(`${repoBase(repo)}/file`, {
    path: normalizePath(path),
    ref: formatRef(options.ref),
    line: options.line && options.line > 0 ? String(options.line) : undefined,
  });
}

export const commitUrl = (repo: string, commitId: string): string =>
  `${repoBase(repo)}/commit/${encodeURIComponent(commitId)}`;

/** `?line=` as a positive whole number; anything else (missing, zero, "abc", "3.5") means no line. */
export function parseLine(value: string | null | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value.trim())) return undefined;
  const line = Number(value);
  return Number.isSafeInteger(line) && line > 0 ? line : undefined;
}

export const compareUrl = (repo: string, base?: string, target?: string): string =>
  withQuery(`${repoBase(repo)}/compare`, { base, target });

/** Streams a file's bytes from the gateway; `download` asks the browser to save instead of display. */
export function rawFileUrl(
  repo: string,
  path: string,
  ref?: RefSelection,
  download = false,
): string {
  const { version, versionType } = toVersionParams(ref);
  return withProjectScope(
    withQuery(`${apiBase(repo)}/raw`, {
      path: normalizePath(path),
      version,
      versionType,
      download: download ? '1' : undefined,
    }),
  );
}
