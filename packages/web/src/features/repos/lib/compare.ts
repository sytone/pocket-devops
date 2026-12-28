import { formatRef, parseRef, type RefSelection } from './version';

export interface CompareRefs {
  base: RefSelection | undefined;
  target: RefSelection | undefined;
}

/** Reads `?base=&target=`. The base falls back to the default branch; the target has no sensible default. */
export function parseCompare(
  params: URLSearchParams,
  defaultBranch: string | undefined,
): CompareRefs {
  const fallback: RefSelection | undefined = defaultBranch
    ? { kind: 'branch', name: defaultBranch }
    : undefined;
  return { base: parseRef(params.get('base')) ?? fallback, target: parseRef(params.get('target')) };
}

/** Writes both refs back; a missing one is left out. */
export function serializeCompare({ base, target }: CompareRefs): URLSearchParams {
  const params = new URLSearchParams();
  const baseText = formatRef(base);
  const targetText = formatRef(target);
  if (baseText) params.set('base', baseText);
  if (targetText) params.set('target', targetText);
  return params;
}

export const swapRefs = ({ base, target }: CompareRefs): CompareRefs => ({
  base: target,
  target: base,
});
