import { Badge } from '@/ui';
import { cx } from '@/lib/cx';
import { votePresentation } from '../model/votes';
import tone from './tone.module.css';
import styles from './VoteIcon.module.css';

interface VoteIconProps {
  vote: number | undefined;
  size?: number;
}

/** Just the glyph, for tight spaces. It announces the vote to screen readers. */
export function VoteIcon({ vote, size = 16 }: VoteIconProps) {
  const { label, tone: toneName, icon: Icon } = votePresentation(vote);
  return (
    <span className={cx(styles.icon, tone[toneName])} role="img" aria-label={label}>
      <Icon size={size} aria-hidden />
    </span>
  );
}

/** Icon and words together: the form used wherever there is room. */
export function VoteBadge({ vote }: { vote: number | undefined }) {
  const { label, tone: toneName, icon: Icon } = votePresentation(vote);
  return (
    <Badge tone={toneName} icon={<Icon aria-hidden />}>
      {label}
    </Badge>
  );
}
