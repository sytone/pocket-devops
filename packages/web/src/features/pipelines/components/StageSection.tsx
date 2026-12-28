import { ChevronRight, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/ui';
import { cx } from '@/lib/cx';
import { pluralize } from '@/lib/format';
import { isFailedStatus, statusPresentation } from '../model/status';
import { canRetryStage, defaultJobOpen, failedFirst, type StageView } from '../model/timeline';
import { JobRow } from './JobRow';
import { StatusIcon } from './StatusIcon';
import { StepDuration } from './StepDuration';
import styles from './StageSection.module.css';

interface StageSectionProps {
  runId: number;
  stage: StageView;
  open: boolean;
  onToggle: () => void;
  onRetry: (stage: StageView) => void;
}

/** One stage: a collapsible header with its state and time, then its jobs (failed ones first). */
export function StageSection({ runId, stage, open, onToggle, onRetry }: StageSectionProps) {
  const { node, checkpoint } = stage;
  const [jobOverrides, setJobOverrides] = useState<Record<string, boolean>>({});
  const jobs = useMemo(
    () => failedFirst(stage.jobs, (job) => isFailedStatus(job.node.status)),
    [stage.jobs],
  );
  const status = node ? statusPresentation(node.status) : undefined;
  const meta = [
    status?.label,
    pluralize(stage.jobs.length, 'job'),
    node && node.attempt > 1 ? `Attempt ${node.attempt}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  const showCheckpoint = checkpoint !== undefined && checkpoint.status !== 'succeeded';
  const retryable = canRetryStage(node);

  return (
    <section className={cx(styles.stage, status?.muted && styles.muted)}>
      <div className={styles.head}>
        <button type="button" className={styles.toggle} aria-expanded={open} onClick={onToggle}>
          <ChevronRight size={18} className={styles.chevron} aria-hidden />
          {node && <StatusIcon status={node.status} size={20} />}
          <span className={styles.titles}>
            <span className={cx(styles.title, 'truncate')}>{stage.title}</span>
            <span className={cx(styles.meta, 'truncate')}>{meta}</span>
          </span>
          {node && (
            <span className={styles.time}>
              <StepDuration node={node} />
            </span>
          )}
        </button>
        {retryable && (
          <Button
            size="sm"
            variant="secondary"
            className={styles.retry}
            icon={<RotateCcw size={16} />}
            aria-label={`Retry stage ${stage.title}`}
            onClick={() => onRetry(stage)}
          >
            Retry
          </Button>
        )}
      </div>

      {open && (
        <ul className={styles.jobs}>
          {showCheckpoint && (
            <li className={styles.checkpoint}>
              <StatusIcon status={checkpoint.status} size={16} />
              <span>
                Approvals and checks: {statusPresentation(checkpoint.status).label.toLowerCase()}
              </span>
            </li>
          )}
          {jobs.map((job) => (
            <JobRow
              key={job.node.id}
              runId={runId}
              job={job}
              open={jobOverrides[job.node.id] ?? defaultJobOpen(job)}
              onToggle={() =>
                setJobOverrides((current) => ({
                  ...current,
                  [job.node.id]: !(current[job.node.id] ?? defaultJobOpen(job)),
                }))
              }
            />
          ))}
          {jobs.length === 0 && !showCheckpoint && (
            <li className={styles.empty}>No jobs have started yet.</li>
          )}
        </ul>
      )}
    </section>
  );
}
