import { describe, expect, it } from 'vitest';
import { REVIEW_VOTES } from '@pocket/shared';
import { makeReviewer, team, avery } from '../testing';
import {
  VOTE_CHOICES,
  reviewHeadline,
  sortReviewers,
  tallyReviewers,
  voteKey,
  votePresentation,
  voteToast,
} from './votes';

describe('voteKey', () => {
  it('maps the five Azure DevOps values', () => {
    expect(voteKey(10)).toBe('approved');
    expect(voteKey(5)).toBe('approvedWithSuggestions');
    expect(voteKey(0)).toBe('none');
    expect(voteKey(-5)).toBe('waitingForAuthor');
    expect(voteKey(-10)).toBe('rejected');
  });

  it('treats a missing vote as no vote and reads odd values as the nearest state', () => {
    expect(voteKey(undefined)).toBe('none');
    expect(voteKey(7)).toBe('approvedWithSuggestions');
    expect(voteKey(-3)).toBe('waitingForAuthor');
  });
});

describe('vote choices', () => {
  it('lists best to worst with reset last, each with distinct wording', () => {
    expect(VOTE_CHOICES.map((choice) => choice.value)).toEqual([10, 5, -5, -10, 0]);
    expect(new Set(VOTE_CHOICES.map((choice) => choice.actionLabel)).size).toBe(
      VOTE_CHOICES.length,
    );
    expect(votePresentation(REVIEW_VOTES.waitingForAuthor).label).toBe('Waiting for author');
  });

  it('words the toast for each outcome', () => {
    expect(voteToast(10)).toMatch(/approved/i);
    expect(voteToast(-10)).toMatch(/rejected/i);
    expect(voteToast(0)).toMatch(/reset/i);
  });
});

describe('tallyReviewers', () => {
  it('counts people by vote, groups separately, and ignores declined reviewers as pending', () => {
    const tally = tallyReviewers([
      makeReviewer({ vote: 10 }),
      makeReviewer({ vote: 5 }),
      makeReviewer({ vote: -5 }),
      makeReviewer({ vote: -10 }),
      makeReviewer({ vote: 0 }),
      makeReviewer({ vote: 0, hasDeclined: true }),
      makeReviewer({ identity: team, isContainer: true }),
    ]);
    expect(tally).toEqual({
      approved: 1,
      suggestions: 1,
      waiting: 1,
      rejected: 1,
      pending: 1,
      total: 6,
      groups: 1,
    });
  });
});

describe('reviewHeadline', () => {
  it('puts the worst news first', () => {
    expect(
      reviewHeadline(tallyReviewers([makeReviewer({ vote: 10 }), makeReviewer({ vote: -10 })]))
        .label,
    ).toBe('Rejected');
    expect(
      reviewHeadline(tallyReviewers([makeReviewer({ vote: 10 }), makeReviewer({ vote: -5 })]))
        .label,
    ).toBe('Waiting for author');
  });

  it('summarises approvals and the empty cases', () => {
    const two = tallyReviewers([makeReviewer({ vote: 10 }), makeReviewer({ vote: 0 })]);
    expect(reviewHeadline(two).label).toBe('1 of 2 approved');
    expect(reviewHeadline(tallyReviewers([makeReviewer({ vote: 5 })])).label).toBe('Approved');
    expect(reviewHeadline(tallyReviewers([])).label).toBe('No reviewers');
    expect(reviewHeadline(tallyReviewers([makeReviewer()])).label).toBe('No votes yet');
  });
});

describe('sortReviewers', () => {
  it('orders required first, people before groups, then the least favourable vote', () => {
    const sorted = sortReviewers([
      makeReviewer({ identity: { ...avery, displayName: 'Zed' }, vote: 10 }),
      makeReviewer({ identity: team, isContainer: true, isRequired: true }),
      makeReviewer({ identity: { ...avery, displayName: 'Bea' }, vote: -5 }),
      makeReviewer({ identity: { ...avery, displayName: 'Cal' }, vote: 10, isRequired: true }),
    ]);
    expect(sorted.map((reviewer) => reviewer.identity.displayName)).toEqual([
      'Cal',
      team.displayName,
      'Bea',
      'Zed',
    ]);
  });
});
