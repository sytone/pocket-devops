import { Timer } from 'lucide-react';
import type { RunSummary } from '@pocket/shared';
import { useNow } from '../hooks/useNow';
import { durationText } from '../model/run';
import { isActiveStatus } from '../model/status';
import styles from './RunDuration.module.css';

type TimedRun = Pick<RunSummary, 'status' | 'startTime' | 'queueTime' | 'durationMs'>;

function DurationChip({ text }: { text: string | undefined }) {
  if (!text) return null;
  return (
    <span className={styles.chip}>
      <Timer size={13} aria-hidden />
      {text}
    </span>
  );
}

// Only this variant subscribes to the shared clock, so finished runs never re-render each second.
function LiveDuration({ run }: { run: TimedRun }) {
  return <DurationChip text={durationText(run, useNow())} />;
}

/** Duration of a run: ticking while it is in progress, fixed once finished, absent when unknown. */
export function RunDuration({ run, live }: { run: TimedRun; live: boolean }) {
  if (live) return <LiveDuration run={run} />;
  // An old run stuck in "queued" or "running" has no meaningful duration to show.
  return <DurationChip text={isActiveStatus(run.status) ? undefined : durationText(run, 0)} />;
}
