import type { CSSProperties, ReactNode } from 'react';
import styles from './BottomBarLayout.module.css';

interface Props {
  /** Pinned to the bottom edge of the screen while the content scrolls (a composer, a primary action). */
  bar: ReactNode;
  /** Height of the fixed chrome above the content (CSS length). Lets the bar rest on the bottom edge of short pages. */
  chrome?: string;
  children: ReactNode;
}

/**
 * Content with a bar that sticks to the bottom of the viewport and comes to rest under the content.
 * The page scrolls (not an inner container), so the bar is sticky and rides above the on-screen keyboard.
 */
export function BottomBarLayout({ bar, chrome, children }: Props) {
  const style = chrome ? ({ '--chrome': chrome } as CSSProperties) : undefined;
  return (
    <div className={styles.layout} style={style}>
      <div className={styles.content}>{children}</div>
      <div className={styles.bar}>{bar}</div>
    </div>
  );
}
