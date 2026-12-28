import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { RunListQuery } from '@pocket/shared';
import {
  DEFAULT_FILTERS,
  filtersFromParams,
  filtersToParams,
  narrowingCount,
  patchFilters,
  toRunQuery,
  type RunFilters,
} from '../model/filters';

export interface RunFilterState {
  filters: RunFilters;
  query: RunListQuery;
  /** How many filters narrow the list (the locked pipeline does not count). */
  narrowing: number;
  update: (patch: Partial<RunFilters>) => void;
  reset: () => void;
}

/**
 * Run filters kept in the URL (so a filtered list can be shared, reloaded or navigated back to). `locked` is a
 * pipeline fixed by the screen. Updates replace history entries: changing a chip is not a navigation.
 */
export function useRunFilters(locked?: number): RunFilterState {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const query = useMemo(() => toRunQuery(filters, locked), [filters, locked]);

  // One functional update per change, so two quick taps never overwrite each other.
  const update = useCallback(
    (patch: Partial<RunFilters>) =>
      setParams(
        (current) => filtersToParams(current, patchFilters(filtersFromParams(current), patch)),
        { replace: true },
      ),
    [setParams],
  );
  const reset = useCallback(
    () => setParams((current) => filtersToParams(current, DEFAULT_FILTERS), { replace: true }),
    [setParams],
  );

  return { filters, query, narrowing: narrowingCount(filters, locked), update, reset };
}
