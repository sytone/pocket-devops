import type { VersionType } from '@pocket/shared';

/** A branch, tag or commit being browsed. "No selection" always means the repository's default branch. */
export interface RefSelection {
  kind: VersionType;
  name: string;
}

export interface VersionParams {
  version?: string;
  versionType?: VersionType;
}

const FULL_SHA = /^[0-9a-f]{40}$/i;
const TAG_PREFIX = 'tag:';
const COMMIT_PREFIX = 'commit:';
const HEADS_PREFIX = 'refs/heads/';
const TAGS_PREFIX = 'refs/tags/';

/** Azure DevOps only resolves commits by their full 40 character id. */
export const isFullSha = (value: string): boolean => FULL_SHA.test(value.trim());

export const shortSha = (sha: string): string => sha.slice(0, 8);

const named = (kind: VersionType, name: string): RefSelection | undefined =>
  name ? { kind, name } : undefined;

/**
 * Reads the `?ref=` URL value. Plain text is a branch, `tag:v1` a tag, `commit:<sha>` or a bare
 * 40 character sha a commit. Full ref names (`refs/heads/x`) from other screens are understood too.
 */
export function parseRef(value: string | null | undefined): RefSelection | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  if (raw.startsWith(HEADS_PREFIX)) return named('branch', raw.slice(HEADS_PREFIX.length));
  if (raw.startsWith(TAGS_PREFIX)) return named('tag', raw.slice(TAGS_PREFIX.length));
  if (raw.startsWith(TAG_PREFIX)) return named('tag', raw.slice(TAG_PREFIX.length));
  if (raw.startsWith(COMMIT_PREFIX)) return named('commit', raw.slice(COMMIT_PREFIX.length));
  if (isFullSha(raw)) return { kind: 'commit', name: raw.toLowerCase() };
  return { kind: 'branch', name: raw };
}

/** Inverse of `parseRef`; `undefined` means "leave the parameter out of the URL". */
export function formatRef(selection: RefSelection | undefined): string | undefined {
  if (!selection) return undefined;
  if (selection.kind === 'tag') return `${TAG_PREFIX}${selection.name}`;
  return selection.name;
}

/** The default branch is represented by the absence of a ref, so URLs stay short and follow the default. */
export function normalizeSelection(
  selection: RefSelection | undefined,
  defaultBranch: string | undefined,
): RefSelection | undefined {
  if (!selection) return undefined;
  if (selection.kind === 'branch' && selection.name === defaultBranch) return undefined;
  return selection;
}

/** Query parameters the git endpoints expect; empty for the default branch (the server pins it). */
export function toVersionParams(selection: RefSelection | undefined): VersionParams {
  if (!selection) return {};
  return { version: selection.name, versionType: selection.kind };
}

/** Stable text for query keys. */
export const refKey = (selection: RefSelection | undefined): string =>
  selection ? `${selection.kind}:${selection.name}` : '';

/** What a person should read: the branch or tag name, or an abbreviated commit id. */
export function refLabel(selection: RefSelection | undefined, defaultBranch?: string): string {
  if (!selection) return defaultBranch ?? 'Default branch';
  return selection.kind === 'commit' ? shortSha(selection.name) : selection.name;
}
