import { cx } from '@/lib/cx';
import { formatCount } from '@/lib/format';
import { passRate, testSegments, type TestCounts } from '../model/testResults';
import styles from './TestSummaryBar.module.css';

const COUNTERS = [
  { key: 'passed', label: 'Passed', pick: (c: TestCounts) => c.passedTests },
  { key: 'failed', label: 'Failed', pick: (c: TestCounts) => c.failedTests },
  { key: 'other', label: 'Other', pick: (c: TestCounts) => c.otherTests },
] as const;

/** Passed / failed / other counts with a proportional bar. The numbers carry the meaning; colour only reinforces it. */
export function TestSummaryBar({ counts }: { counts: TestCounts }) {
  const segments = testSegments(counts);
  const rate = passRate(counts);
  return (
    <div className={styles.summary}>
      <div className={styles.headline}>
        <span className={styles.total}>{formatCount(counts.totalTests)}</span>
        <span className={styles.label}>tests{rate && ` · ${rate} passed`}</span>
      </div>
      <div
        className={styles.bar}
        role="img"
        aria-label={
          segments.map((s) => `${formatCount(s.count)} ${s.label.toLowerCase()}`).join(', ') ||
          'No tests'
        }
      >
        {segments.map((s) => (
          <span
            key={s.key}
            className={cx(styles.segment, styles[s.key])}
            style={{ width: `${s.percent}%` }}
          />
        ))}
      </div>
      <dl className={styles.counters}>
        {COUNTERS.map(({ key, label, pick }) => (
          <div key={key} className={styles.counter}>
            <dt className={styles.counterLabel}>
              <span className={cx(styles.swatch, styles[key])} aria-hidden />
              {label}
            </dt>
            <dd className={styles.counterValue}>{formatCount(pick(counts))}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
