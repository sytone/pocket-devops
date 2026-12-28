import { CircleSlash, Flag, Users } from 'lucide-react';
import type { Reviewer } from '@pocket/shared';
import { Avatar, Badge, Group, ListRow } from '@/ui';
import { sortReviewers } from '../model/votes';
import { VoteBadge } from './VoteIcon';
import styles from './ReviewerList.module.css';

function ReviewerAvatar({ reviewer }: { reviewer: Reviewer }) {
  if (!reviewer.isContainer) return <Avatar person={reviewer.identity} size={32} />;
  return (
    <span className={styles.team} aria-hidden>
      <Users size={16} />
    </span>
  );
}

function ReviewerState({ reviewer }: { reviewer: Reviewer }) {
  if (reviewer.hasDeclined) {
    return (
      <Badge tone="neutral" icon={<CircleSlash aria-hidden />}>
        Declined
      </Badge>
    );
  }
  // Teams never vote themselves; whoever on the team reviews shows up as their own row.
  if (reviewer.isContainer && reviewer.vote === 0) return <Badge tone="neutral">Any member</Badge>;
  return <VoteBadge vote={reviewer.vote} />;
}

function ReviewerRow({ reviewer, isMe }: { reviewer: Reviewer; isMe: boolean }) {
  const notes = [reviewer.isContainer ? 'Team' : undefined, isMe ? 'You' : undefined]
    .filter(Boolean)
    .join(' · ');
  return (
    <ListRow
      leading={<ReviewerAvatar reviewer={reviewer} />}
      title={reviewer.identity.displayName}
      subtitle={notes || undefined}
      meta={
        reviewer.isRequired || reviewer.isFlagged ? (
          <span className={styles.flags}>
            {reviewer.isRequired && <Badge tone="warning">Required</Badge>}
            {reviewer.isFlagged && (
              <Badge tone="danger" icon={<Flag aria-hidden />}>
                Flagged
              </Badge>
            )}
          </span>
        ) : undefined
      }
      trailing={<ReviewerState reviewer={reviewer} />}
    />
  );
}

interface ReviewerListProps {
  reviewers: readonly Reviewer[];
  /** Highlights the signed-in user's own row. */
  currentUserId?: string;
}

/** Everyone asked to review: required ones first, with where each stands. */
export function ReviewerList({ reviewers, currentUserId }: ReviewerListProps) {
  return (
    <Group>
      {sortReviewers(reviewers).map((reviewer) => (
        <ReviewerRow
          key={reviewer.identity.id}
          reviewer={reviewer}
          isMe={reviewer.identity.id === currentUserId}
        />
      ))}
    </Group>
  );
}
