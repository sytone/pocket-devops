import { cx } from '@/lib/cx';
import { PRIORITY_LABELS } from '../model/validation';
import styles from './PriorityTag.module.css';

/** "P1" style marker; the number carries the meaning, colour only reinforces the urgent ones. */
export function PriorityTag({ priority }: { priority?: number }) {
  if (!priority) return null;
  const label = PRIORITY_LABELS[priority];
  return (
    <span
      className={cx(styles.tag, priority === 1 && styles.critical, priority === 2 && styles.high)}
      title={label ? `Priority ${priority}: ${label}` : `Priority ${priority}`}
    >
      <span aria-hidden>P{priority}</span>
      <span className={styles.srOnly}>
        {label ? `Priority ${priority}, ${label}` : `Priority ${priority}`}
      </span>
    </span>
  );
}
