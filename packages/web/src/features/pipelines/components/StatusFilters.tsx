import { ChipRow } from '@/ui';
import { STATUS_OPTIONS, type StatusFilter } from '../model/filters';
import type { RunFilterState } from '../hooks/useRunFilters';

/** The primary run filter, small enough to live in the sticky toolbar. */
export function StatusFilters({ state }: { state: RunFilterState }) {
  return (
    <ChipRow<StatusFilter>
      label="Run status"
      options={STATUS_OPTIONS}
      value={state.filters.status}
      onChange={(status) => state.update({ status })}
    />
  );
}
