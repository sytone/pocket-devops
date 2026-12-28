import type { ReactNode } from 'react';
import styles from './FilterRow.module.css';

/** Horizontally scrolling row of filter chips that bleeds to the screen edges like ChipRow. */
export function FilterRow({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className={styles.row} role="group" aria-label={label}>
      {children}
    </div>
  );
}
