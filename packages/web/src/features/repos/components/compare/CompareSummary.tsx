import { Check } from 'lucide-react';
import type { BranchComparison } from '@pocket/shared';
import { Badge } from '@/ui';
import { formatCount } from '@/lib/format';
import { cx } from '@/lib/cx';
import styles from './CompareSummary.module.css';

interface CompareSummaryProps {
  comparison: BranchComparison;
  base: string;
  target: string;
}

/** How far apart the two refs are, in commits, with a plain-language sentence under the numbers. */
export function CompareSummary({ comparison, base, target }: CompareSummaryProps) {
  const { aheadCount, behindCount } = comparison;

  if (aheadCount === 0 && behindCount === 0) {
    return (
      <p className={styles.same}>
        <Badge tone="success" icon={<Check size={14} />}>
          Same commits
        </Badge>
        <span>
          <b className={styles.name}>{target}</b> and <b className={styles.name}>{base}</b> have the
          same history.
        </span>
      </p>
    );
  }

  return (
    <section className={styles.root} aria-label="Commits ahead and behind">
      <div className={styles.stats}>
        <Stat value={aheadCount} noun="ahead" tone="ahead" />
        <Stat value={behindCount} noun="behind" tone="behind" />
      </div>
      <p className={styles.text}>
        <b className={styles.name}>{target}</b> is {aheadCount}{' '}
        {aheadCount === 1 ? 'commit' : 'commits'} ahead of and {behindCount}{' '}
        {behindCount === 1 ? 'commit' : 'commits'} behind <b className={styles.name}>{base}</b>.
      </p>
    </section>
  );
}

function Stat({ value, noun, tone }: { value: number; noun: string; tone: 'ahead' | 'behind' }) {
  return (
    <div className={cx(styles.stat, styles[tone])}>
      <span className={styles.value}>{formatCount(value)}</span>
      <span className={styles.label}>
        {value === 1 ? 'commit' : 'commits'} {noun}
      </span>
    </div>
  );
}
