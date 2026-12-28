import type { ReactNode } from 'react';
import { PullToRefresh } from './PullToRefresh';
import { TopBar } from './TopBar';
import styles from './Screen.module.css';

interface ScreenProps {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: boolean | string;
  actions?: ReactNode;
  large?: boolean;
  /** Sticky strip under the title: tabs, filters, search. */
  toolbar?: ReactNode;
  /** Enables pull-to-refresh. */
  onRefresh?: () => Promise<unknown> | void;
  /** Floating action (see Fab) rendered above the tab bar. */
  floating?: ReactNode;
  /** Remove the horizontal padding for full-bleed content such as code and logs. */
  bleed?: boolean;
  children: ReactNode;
}

/** Standard page frame: sticky top bar, optional toolbar, padded content, tab-bar-aware bottom inset. */
export function Screen({
  title,
  subtitle,
  back,
  actions,
  large,
  toolbar,
  onRefresh,
  floating,
  bleed,
  children,
}: ScreenProps) {
  const body = <main className={bleed ? styles.contentBleed : styles.content}>{children}</main>;
  return (
    <div className={styles.screen}>
      <TopBar title={title} subtitle={subtitle} back={back} actions={actions} large={large} />
      {toolbar && (
        <div className={styles.toolbar}>
          <div className={styles.toolbarInner}>{toolbar}</div>
        </div>
      )}
      {onRefresh ? <PullToRefresh onRefresh={onRefresh}>{body}</PullToRefresh> : body}
      {floating && <div className={styles.floating}>{floating}</div>}
    </div>
  );
}
