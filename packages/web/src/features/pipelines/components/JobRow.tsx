import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import { cx } from '@/lib/cx';
import { logPath } from '../model/links';
import { statusPresentation } from '../model/status';
import type { JobView } from '../model/timeline';
import { StatusIcon } from './StatusIcon';
import { StepDuration } from './StepDuration';
import { IssueBadges, TaskRow } from './TaskRow';
import styles from './StepRow.module.css';

interface JobRowProps {
  runId: number;
  job: JobView;
  open: boolean;
  onToggle: () => void;
}

/** A job: opens its own log on tap, and a separate 44px control reveals its steps. */
export function JobRow({ runId, job, open, onToggle }: JobRowProps) {
  const { node, tasks } = job;
  const listId = useId();
  const { muted } = statusPresentation(node.status);
  const hasLog = node.logId !== undefined;
  const sub = [job.group, node.attempt > 1 ? `Attempt ${node.attempt}` : undefined, node.workerName]
    .filter(Boolean)
    .join(' · ');

  const content = (
    <>
      <StatusIcon status={node.status} />
      <span className={cx(styles.name, styles.job)}>
        <span className={cx(styles.jobTitle, 'truncate')}>{node.name}</span>
        {sub && <span className={cx(styles.sub, 'truncate')}>{sub}</span>}
      </span>
      <span className={styles.badges}>
        <IssueBadges node={node} />
      </span>
      <span className={styles.time}>
        <StepDuration node={node} />
      </span>
    </>
  );
  const className = cx(styles.main, muted && styles.muted);

  return (
    <li>
      <div className={styles.row}>
        {hasLog ? (
          <Link to={logPath(runId, node.logId!)} className={cx(className, styles.link)}>
            {content}
          </Link>
        ) : (
          <div className={className}>{content}</div>
        )}
        {tasks.length > 0 && (
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            aria-controls={listId}
            aria-label={`${open ? 'Hide' : 'Show'} ${tasks.length} steps of ${node.name}`}
            onClick={onToggle}
          >
            <ChevronDown size={18} aria-hidden />
          </button>
        )}
      </div>
      {open && tasks.length > 0 && (
        <ul id={listId} className={styles.tasks}>
          {tasks.map((task) => (
            <TaskRow key={task.id} runId={runId} task={task} />
          ))}
        </ul>
      )}
    </li>
  );
}
