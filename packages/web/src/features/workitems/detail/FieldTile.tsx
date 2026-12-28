import { Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './FieldTile.module.css';

interface Props {
  label: string;
  children: ReactNode;
  /** Makes the tile a button that opens the field's editor. */
  onEdit?: () => void;
  /** Spans both columns. */
  wide?: boolean;
  /** The value is a placeholder such as "Unassigned". */
  muted?: boolean;
}

/** One labelled value of the field grid. Tappable (with a pencil) when the field can be edited. */
export function FieldTile({ label, children, onEdit, wide, muted }: Props) {
  const body = (
    <>
      <span className={styles.label}>{label}</span>
      <span className={cx(styles.value, muted && styles.muted)}>{children}</span>
    </>
  );

  return (
    <div className={cx(styles.tile, wide && styles.wide)}>
      {onEdit ? (
        <button
          type="button"
          className={cx(styles.content, styles.button)}
          onClick={onEdit}
          aria-label={`Edit ${label.toLowerCase()}`}
        >
          {body}
          <Pencil size={14} className={styles.pencil} aria-hidden />
        </button>
      ) : (
        <div className={styles.content}>{body}</div>
      )}
    </div>
  );
}
