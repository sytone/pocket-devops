import type { RunTimeline, TimelineNode } from '@pocket/shared';
import { FailedStepNav } from './FailedStepNav';
import { RunStatusBadge } from './RunStatusBadge';
import { StepDuration } from './StepDuration';
import styles from './LogToolbar.module.css';

interface LogToolbarProps {
  runId: number;
  logId: number;
  step: TimelineNode | undefined;
  timeline: RunTimeline | undefined;
}

/** Sticky strip above the log: what state the step is in, how long it took, and the failed-step shortcuts. */
export function LogToolbar({ runId, logId, step, timeline }: LogToolbarProps) {
  return (
    <div className={styles.bar}>
      <div className={styles.state}>
        {step && (
          <>
            <RunStatusBadge status={step.status} short />
            <span className={styles.time}>
              <StepDuration node={step} />
            </span>
          </>
        )}
      </div>
      <FailedStepNav runId={runId} logId={logId} timeline={timeline} />
    </div>
  );
}
