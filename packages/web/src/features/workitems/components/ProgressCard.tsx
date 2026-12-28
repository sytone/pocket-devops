import { pluralize } from '@/lib/format';
import { formatAmount, type SprintSummary as Summary } from '../model/sprint';
import styles from './ProgressCard.module.css';

/** Done vs total with a progress bar, plus remaining hours and points when the items carry them. */
export function ProgressCard({
  summary,
  label = 'Sprint progress',
}: {
  summary: Summary;
  label?: string;
}) {
  if (summary.total === 0) return null;
  const facts: string[] = [];
  if (summary.points)
    facts.push(
      `${formatAmount(summary.points.done)} of ${formatAmount(summary.points.total)} points done`,
    );
  if (summary.remainingHours !== undefined)
    facts.push(`${formatAmount(summary.remainingHours)} h remaining`);

  return (
    <section className={styles.card} aria-label={label}>
      <div className={styles.head}>
        <p className={styles.headline}>
          <strong>{summary.done}</strong> of {summary.total} {pluralize(summary.total, 'item')} done
        </p>
        <span className={styles.percent}>{summary.percent}%</span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label="Items done"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={summary.percent}
      >
        <span className={styles.fill} style={{ width: `${summary.percent}%` }} />
      </div>
      {facts.length > 0 && <p className={styles.facts}>{facts.join(' · ')}</p>}
    </section>
  );
}
