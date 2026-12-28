import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { asRole, asStatus, DEFAULT_ROLE, DEFAULT_STATUS, type ListFilters } from '../model/filters';

type FilterKey = 'role' | 'status' | 'repo' | 'q';
export type FilterPatch = Partial<Record<FilterKey, string | undefined>>;

const DEFAULTS: Record<FilterKey, string> = {
  role: DEFAULT_ROLE,
  status: DEFAULT_STATUS,
  repo: '',
  q: '',
};

/**
 * The pull request list filters live in the URL, so a reload, back button or shared link restores them.
 * `update` applies several keys in one navigation; separate setters would overwrite each other.
 */
export function useListFilters() {
  const [params, setParams] = useSearchParams();
  const role = params.get('role') ?? undefined;
  const status = params.get('status') ?? undefined;
  const repo = params.get('repo') ?? undefined;
  const q = params.get('q') ?? undefined;

  const filters = useMemo<ListFilters>(
    () => ({
      role: asRole(role),
      status: asStatus(status),
      repo: repo || undefined,
      q: q || undefined,
    }),
    [role, status, repo, q],
  );

  const update = useCallback(
    (patch: FilterPatch) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(patch) as [FilterKey, string | undefined][]) {
            if (!value || value === DEFAULTS[key]) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const clear = useCallback(
    () => update({ role: undefined, status: undefined, repo: undefined, q: undefined }),
    [update],
  );

  return { filters, update, clear };
}
