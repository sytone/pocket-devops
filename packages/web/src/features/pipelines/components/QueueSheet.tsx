import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Sheet, useToast } from '@/ui';
import { useQueueRun, usePipeline } from '../api';
import { useQueueDraft, type QueuePrefill } from '../hooks/useQueueDraft';
import { describeError } from '../model/run';
import { BranchPickerSheet } from './BranchPickerSheet';
import { PipelinePickerSheet } from './PipelinePickerSheet';
import { QueueForm, type QueuePicker } from './QueueForm';
import { QueueReview } from './QueueReview';
import { blockedReason } from '../model/pipelines';

interface QueueSheetProps {
  open: boolean;
  onClose: () => void;
  prefill?: QueuePrefill;
  /** The pipeline is fixed (opened from a pipeline or run screen). */
  lockPipeline?: boolean;
}

/** Queue a new run. Mounted only while open so every opening starts from its own prefill. */
export function QueueSheet(props: QueueSheetProps) {
  return props.open ? <OpenQueueSheet {...props} /> : null;
}

function OpenQueueSheet({ onClose, prefill = {}, lockPipeline = false }: QueueSheetProps) {
  const state = useQueueDraft(prefill);
  const queue = useQueueRun();
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState<'form' | 'review'>('form');
  const [picker, setPicker] = useState<QueuePicker>();
  const pipeline = usePipeline(state.draft.definitionId).data;
  const blocked = pipeline ? blockedReason(pipeline) !== undefined : false;

  // A picker sheet listens for Escape too; the queue sheet must not close underneath it.
  const pickerRef = useRef(picker);
  useEffect(() => {
    pickerRef.current = picker;
  });
  const requestClose = () => {
    if (pickerRef.current === undefined && !queue.isPending) onClose();
  };

  const submit = async () => {
    if (!state.result.ok) return;
    try {
      const run = await queue.mutateAsync(state.result.payload);
      toast.success(`Queued ${run.pipeline.name} #${run.buildNumber}`);
      onClose();
      navigate(`/pipelines/run/${run.id}`);
    } catch (error) {
      toast.error(describeError(error));
    }
  };

  const ready = state.result.ok && !blocked;
  const footer =
    step === 'form' ? (
      <Button variant="primary" disabled={!ready} onClick={() => setStep('review')}>
        Review
      </Button>
    ) : (
      <>
        <Button variant="secondary" disabled={queue.isPending} onClick={() => setStep('form')}>
          Back
        </Button>
        <Button variant="primary" loading={queue.isPending} onClick={() => void submit()}>
          Run pipeline
        </Button>
      </>
    );

  return (
    <>
      <Sheet
        open
        onClose={requestClose}
        title={step === 'form' ? 'Run pipeline' : 'Confirm run'}
        footer={footer}
        tall={step === 'form'}
      >
        {step === 'form' ? (
          <QueueForm
            state={state}
            lockPipeline={lockPipeline}
            notice={prefill.notice}
            onPick={setPicker}
          />
        ) : (
          <QueueReview draft={state.draft} />
        )}
      </Sheet>
      <PipelinePickerSheet
        open={picker === 'pipeline'}
        onClose={() => setPicker(undefined)}
        value={state.draft.definitionId}
        onSelect={state.setPipeline}
        runnableOnly
      />
      <BranchPickerSheet
        open={picker === 'branch'}
        onClose={() => setPicker(undefined)}
        pipelineId={state.draft.definitionId}
        value={state.draft.branch}
        onSelect={state.setBranch}
        clearLabel="Default branch"
        onClear={() => state.setBranch(undefined)}
      />
    </>
  );
}
