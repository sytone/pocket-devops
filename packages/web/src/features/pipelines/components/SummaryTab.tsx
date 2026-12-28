import type { RunDetail, RunTimeline } from '@pocket/shared';
import { ErrorState, ListSkeleton } from '@/ui';
import { useTimeline } from '../api';
import { failedSteps, rollUpIssues, slowSteps, splitIssues } from '../model/issues';
import { isActiveStatus } from '../model/status';
import { IssueList } from './IssueList';
import { LinkedWorkItems } from './LinkedWorkItems';
import { Notice } from './Notice';
import { ParameterList } from './ParameterList';
import { StepShortcuts } from './StepShortcuts';

/** What went wrong (or slow) first, then what the run was queued with and what it is linked to. */
export function SummaryTab({ run }: { run: RunDetail }) {
  const active = isActiveStatus(run.status);
  const timeline = useTimeline(run.id, active);

  return (
    <>
      {timeline.isPending && <ListSkeleton rows={3} />}
      {timeline.isError && !timeline.data && (
        <ErrorState error={timeline.error} onRetry={() => void timeline.refetch()} />
      )}
      {timeline.data && <Findings runId={run.id} timeline={timeline.data} active={active} />}
      <ParameterList title="Parameters" values={run.templateParameters} />
      <ParameterList title="Variables" values={run.parameters} />
      <LinkedWorkItems runId={run.id} />
    </>
  );
}

function Findings({
  runId,
  timeline,
  active,
}: {
  runId: number;
  timeline: RunTimeline;
  active: boolean;
}) {
  const { errors, warnings } = splitIssues(rollUpIssues(timeline));
  const failed = failedSteps(timeline);
  const slow = slowSteps(timeline);
  const nothing = errors.length === 0 && warnings.length === 0 && failed.length === 0;

  return (
    <>
      {nothing && (
        <Notice tone="info">
          {active
            ? 'No errors or warnings so far. This updates while the run is in progress.'
            : 'No errors or warnings were reported.'}
        </Notice>
      )}
      <StepShortcuts runId={runId} title="Failed steps" steps={failed} />
      <IssueList runId={runId} title="Errors" issues={errors} />
      <IssueList runId={runId} title="Warnings" issues={warnings} />
      <StepShortcuts runId={runId} title="Slowest steps" steps={slow} showDuration />
    </>
  );
}
