import { ConfirmSheet, useToast } from '@/ui';
import { useCancelRun } from '../api';
import { describeError } from '../model/run';

interface CancelRunSheetProps {
  open: boolean;
  onClose: () => void;
  runId: number;
  /** "Pipeline #1.2" for the confirmation text. */
  label: string;
}

/** Asks before stopping a build: cancelling is immediate and cannot be undone. */
export function CancelRunSheet({ open, onClose, runId, label }: CancelRunSheetProps) {
  const cancel = useCancelRun(runId);
  const toast = useToast();

  const confirm = async () => {
    try {
      await cancel.mutateAsync();
      toast.success('Cancellation requested');
      onClose();
    } catch (error) {
      toast.error(describeError(error));
    }
  };

  return (
    <ConfirmSheet
      open={open}
      title="Cancel this run?"
      description={`${label} will stop. Steps that are already running are interrupted and the run is marked as canceled. This cannot be undone.`}
      confirmLabel="Cancel run"
      dismissLabel="Keep running"
      danger
      loading={cancel.isPending}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}
