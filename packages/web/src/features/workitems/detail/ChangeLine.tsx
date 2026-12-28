import { ArrowRight, Minus, Plus } from 'lucide-react';
import type { HistoryChange } from '../model/history';
import { describeChange } from '../model/history';
import styles from './ChangeLine.module.css';

/** One field change: "State: Active → Resolved". Not colour-only: the arrow and the strike-through carry the meaning. */
export function ChangeLine({ change }: { change: HistoryChange }) {
  return (
    <li className={styles.line} aria-label={describeChange(change)}>
      <span className={styles.label}>{change.label}</span>
      <span className={styles.values} aria-hidden>
        {change.from !== undefined && <span className={styles.from}>{change.from}</span>}
        {change.from !== undefined && change.to !== undefined && (
          <ArrowRight size={14} className={styles.arrow} />
        )}
        {change.to !== undefined && <span className={styles.to}>{change.to}</span>}
        {change.to === undefined && <span className={styles.cleared}>cleared</span>}
      </span>
    </li>
  );
}

/** A link added to or removed from the item in one revision. */
export function LinkChangeLine({ text, removed }: { text: string; removed?: boolean }) {
  const Icon = removed ? Minus : Plus;
  return (
    <li className={styles.line}>
      <span className={styles.label}>
        <Icon size={14} aria-hidden className={styles.linkIcon} />
        {removed ? 'Link removed' : 'Link added'}
      </span>
      <span className={styles.values}>
        <span className={removed ? styles.from : styles.to}>{text}</span>
      </span>
    </li>
  );
}
