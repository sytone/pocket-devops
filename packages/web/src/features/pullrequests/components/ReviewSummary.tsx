import { AvatarStack } from '@/ui';
import { cx } from '@/lib/cx';
import type { Reviewer } from '@pocket/shared';
import { reviewHeadline, tallyReviewers } from '../model/votes';
import tone from './tone.module.css';
import styles from './ReviewSummary.module.css';

interface ReviewSummaryProps {
  reviewers: readonly Reviewer[];
  avatarSize?: 20 | 24;
}

/** Who is reviewing and how it stands: avatars plus one line of icon and text. */
export function ReviewSummary({ reviewers, avatarSize = 20 }: ReviewSummaryProps) {
  const headline = reviewHeadline(tallyReviewers(reviewers));
  const people = reviewers
    .filter((reviewer) => !reviewer.isContainer)
    .map((reviewer) => reviewer.identity);
  const Icon = headline.icon;

  return (
    <span className={styles.summary}>
      <AvatarStack people={people} max={3} size={avatarSize} />
      <span className={cx(styles.headline, tone[headline.tone])}>
        <Icon size={14} aria-hidden />
        <span>{headline.label}</span>
      </span>
    </span>
  );
}
