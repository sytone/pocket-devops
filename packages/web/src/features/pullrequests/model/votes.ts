import {
  CircleCheck,
  CircleDashed,
  CircleX,
  Hourglass,
  MessageCircleCheck,
  type LucideIcon,
} from 'lucide-react';
import { REVIEW_VOTES, type ReviewVote, type Reviewer, type Tone } from '@pocket/shared';

export type VoteKey =
  'approved' | 'approvedWithSuggestions' | 'none' | 'waitingForAuthor' | 'rejected';

export interface VotePresentation {
  key: VoteKey;
  value: ReviewVote;
  /** State: "Approved". */
  label: string;
  /** Verb for the person voting: "Approve". */
  actionLabel: string;
  description: string;
  tone: Tone;
  icon: LucideIcon;
}

const PRESENTATION: Record<VoteKey, VotePresentation> = {
  approved: {
    key: 'approved',
    value: REVIEW_VOTES.approved,
    label: 'Approved',
    actionLabel: 'Approve',
    description: 'Looks good to merge.',
    tone: 'success',
    icon: CircleCheck,
  },
  approvedWithSuggestions: {
    key: 'approvedWithSuggestions',
    value: REVIEW_VOTES.approvedWithSuggestions,
    label: 'Approved with suggestions',
    actionLabel: 'Approve with suggestions',
    description: 'Good to merge, with optional improvements.',
    tone: 'success',
    icon: MessageCircleCheck,
  },
  none: {
    key: 'none',
    value: REVIEW_VOTES.none,
    label: 'No vote',
    actionLabel: 'Reset vote',
    description: 'Remove your vote.',
    tone: 'neutral',
    icon: CircleDashed,
  },
  waitingForAuthor: {
    key: 'waitingForAuthor',
    value: REVIEW_VOTES.waitingForAuthor,
    label: 'Waiting for author',
    actionLabel: 'Wait for author',
    description: 'Changes are needed before this can merge.',
    tone: 'warning',
    icon: Hourglass,
  },
  rejected: {
    key: 'rejected',
    value: REVIEW_VOTES.rejected,
    label: 'Rejected',
    actionLabel: 'Reject',
    description: 'This should not merge as it is.',
    tone: 'danger',
    icon: CircleX,
  },
};

/** Order shown in the vote sheet: best to worst, with reset last. */
export const VOTE_CHOICES: readonly VotePresentation[] = [
  PRESENTATION.approved,
  PRESENTATION.approvedWithSuggestions,
  PRESENTATION.waitingForAuthor,
  PRESENTATION.rejected,
  PRESENTATION.none,
];

/** Azure DevOps stores votes as -10, -5, 0, 5, 10; anything in between is read as the nearest state. */
export function voteKey(vote: number | undefined): VoteKey {
  if (vote === undefined || vote === 0) return 'none';
  if (vote >= 10) return 'approved';
  if (vote > 0) return 'approvedWithSuggestions';
  if (vote <= -10) return 'rejected';
  return 'waitingForAuthor';
}

export const votePresentation = (vote: number | undefined): VotePresentation =>
  PRESENTATION[voteKey(vote)];

export interface ReviewTally {
  approved: number;
  suggestions: number;
  waiting: number;
  rejected: number;
  /** Reviewers who have not voted yet (declined reviewers do not count). */
  pending: number;
  /** People who can vote. */
  total: number;
  /** Groups (teams) added as reviewers; they do not vote themselves. */
  groups: number;
}

export function tallyReviewers(reviewers: readonly Reviewer[]): ReviewTally {
  const people = reviewers.filter((reviewer) => !reviewer.isContainer);
  const tally: ReviewTally = {
    approved: 0,
    suggestions: 0,
    waiting: 0,
    rejected: 0,
    pending: 0,
    total: people.length,
    groups: reviewers.length - people.length,
  };
  for (const reviewer of people) {
    switch (voteKey(reviewer.vote)) {
      case 'approved':
        tally.approved++;
        break;
      case 'approvedWithSuggestions':
        tally.suggestions++;
        break;
      case 'waitingForAuthor':
        tally.waiting++;
        break;
      case 'rejected':
        tally.rejected++;
        break;
      default:
        if (!reviewer.hasDeclined) tally.pending++;
    }
  }
  return tally;
}

/** Required reviewers first, people before teams, then the least favourable votes so problems surface. */
export function sortReviewers(reviewers: readonly Reviewer[]): Reviewer[] {
  return [...reviewers].sort(
    (a, b) =>
      Number(b.isRequired) - Number(a.isRequired) ||
      Number(a.isContainer) - Number(b.isContainer) ||
      a.vote - b.vote ||
      a.identity.displayName.localeCompare(b.identity.displayName),
  );
}

export interface ReviewHeadline {
  label: string;
  tone: Tone;
  icon: LucideIcon;
}

/** One line that says how the review stands, worst news first. */
export function reviewHeadline(tally: ReviewTally): ReviewHeadline {
  if (tally.rejected > 0) return { label: 'Rejected', tone: 'danger', icon: CircleX };
  if (tally.waiting > 0) return { label: 'Waiting for author', tone: 'warning', icon: Hourglass };
  const approvals = tally.approved + tally.suggestions;
  if (approvals > 0) {
    return {
      label: tally.total > 1 ? `${approvals} of ${tally.total} approved` : 'Approved',
      tone: 'success',
      icon: CircleCheck,
    };
  }
  if (tally.total === 0 && tally.groups === 0)
    return { label: 'No reviewers', tone: 'neutral', icon: CircleDashed };
  return { label: 'No votes yet', tone: 'neutral', icon: CircleDashed };
}

/** Sentence for the toast after voting. */
export function voteToast(vote: number): string {
  switch (voteKey(vote)) {
    case 'approved':
      return 'You approved this pull request.';
    case 'approvedWithSuggestions':
      return 'You approved with suggestions.';
    case 'waitingForAuthor':
      return 'Marked as waiting for the author.';
    case 'rejected':
      return 'You rejected this pull request.';
    default:
      return 'Your vote was reset.';
  }
}
