import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Notice.module.css';

interface NoticeProps {
  tone?: 'info' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
  className?: string;
}

/** An inline callout. The icon and the optional title carry the meaning, not just the colour. */
export function Notice({ tone = 'info', title, children, className }: NoticeProps) {
  const Icon = tone === 'info' ? Info : TriangleAlert;
  return (
    <div
      className={cx(styles.notice, styles[tone], className)}
      role={tone === 'info' ? 'note' : 'alert'}
    >
      <Icon size={18} className={styles.icon} aria-hidden />
      <div className={styles.text}>
        {title && <strong className={styles.title}>{title}</strong>}
        <span>{children}</span>
      </div>
    </div>
  );
}
