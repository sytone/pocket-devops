import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Banner.module.css';

interface BannerProps {
  tone?: 'info' | 'warning';
  children: ReactNode;
  /** Optional link or button shown under the text. */
  action?: ReactNode;
}

/** Inline notice for partial or limited content (truncated files, capped lists). */
export function Banner({ tone = 'info', children, action }: BannerProps) {
  const Icon = tone === 'warning' ? TriangleAlert : Info;
  return (
    <div className={cx(styles.banner, styles[tone])} role="note">
      <Icon size={18} className={styles.icon} aria-hidden />
      <div className={styles.text}>
        <p>{children}</p>
        {action}
      </div>
    </div>
  );
}
