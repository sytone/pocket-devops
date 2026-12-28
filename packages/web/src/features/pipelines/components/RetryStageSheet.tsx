import { useState } from 'react';
import { ConfirmSheet, Toggle, useToast } from '@/ui';
import { useRetryStage } from '../api';
import { describeError } from '../model/run';
import type { StageView } from '../model/timeline';

interface RetryStageSheetProps {
  runId: number;
  /** The stage to retry; the sheet is open while one is set. */
  stage: StageView | undefined;
  onClose: () => void;
}

export function RetryStageSheet({ runId, stage, onClose }: RetryStageSheetProps) {
  // Keyed by stage so the toggle starts off for every stage.
  return stage ? (
    <OpenRetrySheet key={stage.id} runId={runId} stage={stage} onClose={onClose} />
  ) : null;
}

function OpenRetrySheet({ runId, stage, onClose }: RetryStageSheetProps & { stage: StageView }) {
  const retry = useRetryStage(runId);
  const toast = useToast();
  const [all, setAll] = useState(false);
  const identifier = stage.node?.identifier;

  const confirm = async () => {
    if (!identifier) return;
    try {
      await retry.mutateAsync({ stage: identifier, forceRetryAllJobs: all });
      toast.success(`Retrying ${stage.title}`);
      onClose();
    } catch (error) {
      toast.error(describeError(error));
    }
  };

  return (
    <ConfirmSheet
      open
      title={`Retry ${stage.title}?`}
      description="The failed jobs in this stage run again, and the run goes back to in progress. Earlier stages are not repeated."
      confirmLabel="Retry stage"
      loading={retry.isPending}
      onConfirm={() => void confirm()}
      onClose={onClose}
    >
      <Toggle
        label="Retry all jobs"
        description="Also run the jobs that already succeeded in this stage."
        checked={all}
        onChange={setAll}
      />
    </ConfirmSheet>
  );
}
