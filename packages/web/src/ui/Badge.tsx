import type { ReactNode } from 'react';
import type { Tone } from '@pocket/shared';
import { cx } from '@/lib/cx';
import styles from './Badge.module.css';

interface BadgeProps {
  tone?: Tone;
  icon?: ReactNode;
  /** `solid` is reserved for the single most important state on a screen. */
  solid?: boolean;
  children: ReactNode;
  className?: string;
}

/** Compact status label. Colour is always paired with text or an icon, never alone. */
export function Badge({ tone = 'neutral', icon, solid, children, className }: BadgeProps) {
  return (
    <span className={cx(styles.badge, styles[tone], solid && styles.solid, className)}>
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Small coloured dot used in dense meta lines (work item state, branch status). */
export function Dot({ tone = 'neutral', pulse }: { tone?: Tone; pulse?: boolean }) {
  return (
    <span className={cx(styles.dot, styles[`dot_${tone}`], pulse && styles.pulse)} aria-hidden />
  );
}
