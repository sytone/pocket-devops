import { Badge } from '@/ui';
import { cx } from '@/lib/cx';
import { statusPresentation, type NodeStatus } from '../model/status';
import styles from './RunStatusBadge.module.css';

interface RunStatusBadgeProps {
  status: NodeStatus | undefined;
  /** Use the most important state on a screen (the run detail header). */
  solid?: boolean;
  /** "Partial" instead of "Partially succeeded", for tight rows. */
  short?: boolean;
  className?: string;
}

/** Status as icon + text, never colour alone. Running states pulse. */
export function RunStatusBadge({ status, solid, short, className }: RunStatusBadgeProps) {
  const { icon: Icon, label, shortLabel, tone, pulse } = statusPresentation(status);
  return (
    <Badge
      tone={tone}
      solid={solid}
      className={cx(pulse && styles.pulse, className)}
      icon={<Icon aria-hidden />}
    >
      {short ? shortLabel : label}
    </Badge>
  );
}
