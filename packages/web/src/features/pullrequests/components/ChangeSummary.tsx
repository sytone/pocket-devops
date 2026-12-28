import { pluralize } from '@/lib/format';
import type { ChangeCounts } from '../model/files';
import styles from './ChangeSummary.module.css';

/** One line that says how big the change is: "12 files · 3 added · 8 modified · 1 deleted". */
export function ChangeSummary({ counts }: { counts: ChangeCounts }) {
  const parts = [
    pluralize(counts.total, 'file'),
    counts.added > 0 && `${counts.added} added`,
    counts.modified > 0 && `${counts.modified} modified`,
    counts.deleted > 0 && `${counts.deleted} deleted`,
    counts.renamed > 0 && `${counts.renamed} renamed`,
  ].filter(Boolean);
  return <p className={styles.summary}>{parts.join(' · ')}</p>;
}
