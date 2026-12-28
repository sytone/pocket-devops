import type { ReactNode } from 'react';
import styles from './ListNote.module.css';

/** Small muted line under a list, e.g. "Showing the first 200 of 540 items". */
export function ListNote({ children }: { children: ReactNode }) {
  return <p className={styles.note}>{children}</p>;
}
