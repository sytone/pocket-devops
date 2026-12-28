import { ChevronDown, ChevronUp } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import type { RunTimeline } from '@pocket/shared';
import { IconButton } from '@/ui';
import { pluralize } from '@/lib/format';
import { adjacentFailedSteps, failedSteps, type StepRef } from '../model/issues';
import { logPath } from '../model/links';
import styles from './FailedStepNav.module.css';

interface FailedStepNavProps {
  runId: number;
  logId: number;
  timeline: RunTimeline | undefined;
}

/** Jumps between the failed steps of a run without going back to the stage list. Hidden when there is nowhere to go. */
export function FailedStepNav({ runId, logId, timeline }: FailedStepNavProps) {
  const navigate = useNavigate();
  const steps = useMemo(() => failedSteps(timeline), [timeline]);
  const { previous, next, index } = adjacentFailedSteps(steps, logId);
  if (steps.length === 0 || (index !== -1 && steps.length === 1)) return null;

  const go = (step: StepRef | undefined) => {
    if (step) navigate(logPath(runId, step.logId), { replace: true });
  };
  return (
    <nav className={styles.nav} aria-label="Failed steps">
      <IconButton label="Previous failed step" disabled={!previous} onClick={() => go(previous)}>
        <ChevronUp size={20} />
      </IconButton>
      <span className={styles.label}>
        {index === -1
          ? pluralize(steps.length, 'failed step')
          : `Failed step ${index + 1} of ${steps.length}`}
      </span>
      <IconButton label="Next failed step" disabled={!next} onClick={() => go(next)}>
        <ChevronDown size={20} />
      </IconButton>
    </nav>
  );
}
