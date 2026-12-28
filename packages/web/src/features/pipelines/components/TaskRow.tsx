import { Link } from 'react-router';
import type { TimelineNode } from '@pocket/shared';
import { Badge } from '@/ui';
import { cx } from '@/lib/cx';
import { pluralize } from '@/lib/format';
import { logPath } from '../model/links';
import { statusPresentation } from '../model/status';
import { StatusIcon } from './StatusIcon';
import { StepDuration } from './StepDuration';
import styles from './StepRow.module.css';

/** Error and warning counts for a step, as text so they read without colour. */
export function IssueBadges({ node }: { node: TimelineNode }) {
  const errors = node.issues.filter((i) => i.type === 'error').length;
  const warnings = node.issues.length - errors;
  return (
    <>
      {errors > 0 && <Badge tone="danger">{pluralize(errors, 'error')}</Badge>}
      {warnings > 0 && <Badge tone="warning">{pluralize(warnings, 'warning')}</Badge>}
    </>
  );
}

/** One step of a job. Opens its log when it has one; skipped and pending steps are quiet. */
export function TaskRow({ runId, task }: { runId: number; task: TimelineNode }) {
  const { muted } = statusPresentation(task.status);
  const content = (
    <>
      <StatusIcon status={task.status} size={16} />
      <span className={cx(styles.name, 'truncate')}>{task.name}</span>
      <span className={styles.badges}>
        <IssueBadges node={task} />
      </span>
      <span className={styles.time}>
        <StepDuration node={task} />
      </span>
    </>
  );
  const className = cx(styles.main, styles.task, muted && styles.muted);
  return (
    <li className={styles.row}>
      {task.logId !== undefined ? (
        <Link to={logPath(runId, task.logId)} className={cx(className, styles.link)}>
          {content}
        </Link>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}
