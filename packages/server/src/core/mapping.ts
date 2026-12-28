import type { IdentityRef } from '@pocket/shared';

/** Identity shape as ADO returns it on work items, PRs, builds, comments… */
export interface RawIdentity {
  id?: string;
  displayName?: string;
  uniqueName?: string;
  imageUrl?: string;
  url?: string;
  descriptor?: string;
  isContainer?: boolean;
  _links?: { avatar?: { href?: string } };
}

/** Routes an Azure DevOps URL through our authenticated, allow-listed media proxy. */
export const mediaUrl = (url?: string): string | undefined =>
  url ? `/api/media?url=${encodeURIComponent(url)}` : undefined;

/** Splits "Display Name <user@host>" into its two parts; the bracket part is optional. */
function splitAngleBracket(value: string): { name: string; bracket?: string } {
  const match = /^(.*?)\s*<([^>]+)>$/.exec(value.trim());
  return match && match[1] ? { name: match[1], bracket: match[2] } : { name: value.trim() };
}

function parseIdentityString(value: string): IdentityRef {
  const { name, bracket } = splitAngleBracket(value);
  const uniqueName = bracket ?? name;
  return { id: uniqueName, displayName: name, uniqueName };
}

const GROUP_SCOPE_PREFIX = /^\[[^\]]+\]\\/;

/** Groups are named "[Project]\Group"; the scope prefix is noise on a phone. */
function displayNameOf(name: string, isContainer?: boolean): string {
  return isContainer ? name.replace(GROUP_SCOPE_PREFIX, '') : name;
}

/** Group identities use opaque `vstfs:///…` unique names that mean nothing to a person. */
const readableUniqueName = (value?: string): string | undefined =>
  value && !value.startsWith('vstfs:') ? value : undefined;

export function mapIdentity(raw?: RawIdentity | string | null): IdentityRef | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'string') return parseIdentityString(raw);
  const source = raw.displayName ?? raw.uniqueName;
  if (!source) return undefined;
  // Some service identities carry their id in the display name: "Name <guid>".
  const { name, bracket } = splitAngleBracket(source);
  const displayName = displayNameOf(name, raw.isContainer);
  return {
    id: raw.id ?? raw.descriptor ?? readableUniqueName(raw.uniqueName) ?? bracket ?? name,
    displayName,
    uniqueName: readableUniqueName(raw.uniqueName) ?? bracket ?? displayName,
    imageUrl: mediaUrl(avatarHref(raw)),
  };
}

/** For fields that must always show someone, e.g. the author of a pull request. */
export const mapIdentityOrUnknown = (raw?: RawIdentity | string | null): IdentityRef =>
  mapIdentity(raw) ?? { id: 'unknown', displayName: 'Unknown', uniqueName: 'unknown' };

/** Only `_apis` avatar URLs are fetchable with our token; legacy `_api/_common` ones are not. */
function avatarHref(raw: RawIdentity): string | undefined {
  const candidates = [raw._links?.avatar?.href, raw.imageUrl];
  return candidates.find((url) => url?.includes('/_apis/'));
}

const REF_PREFIXES = ['refs/heads/', 'refs/tags/'];

/** "refs/heads/main" → "main". Leaves other values untouched. */
export function shortRefName(ref?: string): string {
  if (!ref) return '';
  const prefix = REF_PREFIXES.find((p) => ref.startsWith(p));
  return prefix ? ref.slice(prefix.length) : ref;
}

/** "main" → "refs/heads/main". Leaves fully qualified refs untouched. */
export function toBranchRef(name: string): string {
  return name.startsWith('refs/') ? name : `refs/heads/${name}`;
}

export const toIsoOrUndefined = (value?: string | null): string | undefined =>
  value ? new Date(value).toISOString() : undefined;

/** ADO uses 0001-01-01 as "no date". */
export const isRealDate = (value?: string | null): value is string =>
  !!value && !value.startsWith('0001-01-01');
