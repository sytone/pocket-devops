import type { RefInfo } from '@pocket/shared';
import { isFullSha, type RefSelection } from './version';

/** The server returns at most this many refs per request and cannot page. */
export const REF_LIST_CAP = 100;

/** The default branch first, everything else in the server's (alphabetical) order. */
export function orderRefs(refs: readonly RefInfo[]): RefInfo[] {
  return [...refs].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

/** A full list means there may be more refs than shown, so the UI suggests searching. */
export const isRefListCapped = (count: number): boolean => count >= REF_LIST_CAP;

/** A pasted full commit id is offered as a choice of its own, since commits are not listed. */
export function commitFromQuery(query: string): RefSelection | undefined {
  const text = query.trim();
  return isFullSha(text) ? { kind: 'commit', name: text.toLowerCase() } : undefined;
}

export const sameSelection = (a: RefSelection | undefined, b: RefSelection | undefined): boolean =>
  a?.kind === b?.kind && a?.name === b?.name;
