import { cx } from '@/lib/cx';
import { statusPresentation, type NodeStatus } from '../model/status';
import styles from './StatusIcon.module.css';

interface StatusIconProps {
  status: NodeStatus | undefined;
  size?: number;
  className?: string;
}

/**
 * Status glyph for dense rows (stages, jobs, tasks). The shape differs per status so colour is never the only
 * cue. Running work breathes gently.
 */
export function StatusIcon({ status, size = 18, className }: StatusIconProps) {
  const { icon: Icon, label, tone, pulse, muted } = statusPresentation(status);
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cx(
        styles.icon,
        styles[tone],
        pulse && styles.pulse,
        muted && styles.muted,
        className,
      )}
    >
      <Icon size={size} aria-hidden />
    </span>
  );
}
