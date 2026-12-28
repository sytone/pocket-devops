import { useState } from 'react';
import { ChipRow, FilterChip, PickerSheet } from '@/ui';
import { usePipeline } from '../api';
import {
  REASON_OPTIONS,
  RESULT_OPTIONS,
  type ReasonFilter,
  type ResultFilter,
} from '../model/filters';
import type { RunFilterState } from '../hooks/useRunFilters';
import { BranchPickerSheet } from './BranchPickerSheet';
import { PipelinePickerSheet } from './PipelinePickerSheet';
import styles from './RunFilterBar.module.css';

type Picker = 'pipeline' | 'branch' | 'reason';
type ResultChoice = ResultFilter | 'any';

const RESULT_CHOICES: { value: ResultChoice; label: string }[] = [
  { value: 'any', label: 'Any result' },
  ...RESULT_OPTIONS,
];

interface RunFilterBarProps {
  state: RunFilterState;
  /** Pipeline fixed by the screen: its picker is hidden and the branch filter always applies to it. */
  lockedPipelineId?: number;
}

/** Secondary run filters: result (once completed), only mine, pipeline, branch and reason. */
export function RunFilterBar({ state, lockedPipelineId }: RunFilterBarProps) {
  const { filters, update, reset, narrowing } = state;
  const [picker, setPicker] = useState<Picker>();
  const pipelineId = lockedPipelineId ?? filters.pipeline;
  const pipelineName = usePipeline(filters.pipeline).data?.name;
  const reasonLabel = REASON_OPTIONS.find((o) => o.value === filters.reason)?.label;
  const close = () => setPicker(undefined);

  return (
    <div className={styles.root}>
      {filters.status === 'completed' && (
        <ChipRow<ResultChoice>
          label="Result"
          options={RESULT_CHOICES}
          value={filters.result ?? 'any'}
          onChange={(value) => update({ result: value === 'any' ? undefined : value })}
        />
      )}

      <div className={styles.chips}>
        <FilterChip
          label="Only mine"
          active={filters.mine}
          onClick={() => update({ mine: !filters.mine })}
        />
        {lockedPipelineId === undefined && (
          <FilterChip label="Pipeline" value={pipelineName} onClick={() => setPicker('pipeline')} />
        )}
        {pipelineId !== undefined && (
          <FilterChip label="Branch" value={filters.branch} onClick={() => setPicker('branch')} />
        )}
        <FilterChip label="Reason" value={reasonLabel} onClick={() => setPicker('reason')} />
        {narrowing > 0 && <FilterChip label="Clear filters" active={false} onClick={reset} />}
      </div>

      <PipelinePickerSheet
        open={picker === 'pipeline'}
        onClose={close}
        value={filters.pipeline}
        onSelect={(pipeline) => update({ pipeline })}
        onClear={() => update({ pipeline: undefined })}
      />
      <BranchPickerSheet
        open={picker === 'branch'}
        onClose={close}
        pipelineId={pipelineId}
        value={filters.branch}
        onSelect={(branch) => update({ branch })}
        clearLabel="All branches"
        onClear={() => update({ branch: undefined })}
      />
      <PickerSheet<ReasonFilter>
        open={picker === 'reason'}
        title="Why it ran"
        options={REASON_OPTIONS}
        value={filters.reason}
        onSelect={(reason) => update({ reason })}
        onClose={close}
        clearLabel="Any reason"
        onClear={() => update({ reason: undefined })}
      />
    </div>
  );
}
