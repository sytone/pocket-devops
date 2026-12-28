import { cx } from '@/lib/cx';
import styles from './TagChips.module.css';

interface Props {
  tags: readonly string[];
  /** Tags shown before the rest collapse into "+N". */
  max?: number;
  /** Let the chips flow onto several lines instead of staying on one. */
  wrap?: boolean;
}

/** A few tags as small chips with a "+N" for the rest. */
export function TagChips({ tags, max = 2, wrap = false }: Props) {
  if (tags.length === 0) return null;
  const shown = tags.slice(0, max);
  const hidden = tags.length - shown.length;
  return (
    <span className={cx(styles.tags, wrap && styles.wrap)}>
      {shown.map((tag) => (
        <span key={tag} className={styles.tag}>
          {tag}
        </span>
      ))}
      {hidden > 0 && (
        <span className={styles.more} title={tags.slice(max).join(', ')}>
          +{hidden}
        </span>
      )}
    </span>
  );
}
