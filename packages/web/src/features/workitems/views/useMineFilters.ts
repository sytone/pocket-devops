import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import {
  DEFAULT_SCOPE,
  DEFAULT_SORT,
  DEFAULT_STATE_FILTER,
  parseScope,
  parseSort,
  parseStateFilter,
  type MineFilters,
} from '../model/listFilters';

const KEYS = ['scope', 'state', 'type', 'sort', 'q'] as const;

/** The "Mine" list filters, kept in the URL; defaults are left out of it. */
export function useMineFilters() {
  const [params, setParams] = useSearchParams();

  const filters: MineFilters = useMemo(
    () => ({
      scope: parseScope(params.get('scope')),
      state: parseStateFilter(params.get('state')),
      type: params.get('type') || undefined,
      sort: parseSort(params.get('sort')),
      q: params.get('q') ?? '',
    }),
    [params],
  );

  const set = useCallback(
    (patch: Partial<MineFilters>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          const write = (key: (typeof KEYS)[number], value: string | undefined, fallback = '') => {
            if (!value || value === fallback) next.delete(key);
            else next.set(key, value);
          };
          if ('scope' in patch) write('scope', patch.scope, DEFAULT_SCOPE);
          if ('state' in patch) write('state', patch.state, DEFAULT_STATE_FILTER);
          if ('type' in patch) write('type', patch.type);
          if ('sort' in patch) write('sort', patch.sort, DEFAULT_SORT);
          if ('q' in patch) write('q', patch.q?.trim());
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const reset = useCallback(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        KEYS.forEach((key) => next.delete(key));
        return next;
      },
      { replace: true },
    );
  }, [setParams]);

  return { filters, set, reset };
}
