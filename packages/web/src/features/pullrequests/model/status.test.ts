import { describe, expect, it } from 'vitest';
import { makePullRequest } from '../testing';
import { mergePresentation, mergeProblem, pullRequestState, statePresentation } from './status';

describe('pullRequestState', () => {
  it('reads an active draft as its own state', () => {
    expect(pullRequestState(makePullRequest({ isDraft: true }))).toBe('draft');
  });

  it('keeps the real status for anything not active, even when the draft flag lingers', () => {
    expect(pullRequestState(makePullRequest({ status: 'completed', isDraft: true }))).toBe(
      'completed',
    );
    expect(pullRequestState(makePullRequest({ status: 'abandoned' }))).toBe('abandoned');
    expect(pullRequestState(makePullRequest())).toBe('active');
  });

  it('labels every state in words', () => {
    expect(statePresentation('draft').label).toBe('Draft');
    expect(statePresentation('abandoned').label).toBe('Abandoned');
  });
});

describe('merge status', () => {
  it('flags conflicts and failures as blocking completion', () => {
    expect(mergePresentation('conflicts')).toMatchObject({
      label: 'Merge conflicts',
      blocksCompletion: true,
    });
    expect(mergePresentation('failure')?.blocksCompletion).toBe(true);
  });

  it('does not block on a pending or policy-driven state', () => {
    expect(mergePresentation('queued')?.blocksCompletion).toBe(false);
    expect(mergePresentation('rejectedByPolicy')?.blocksCompletion).toBe(false);
  });

  it('ignores unknown states and keeps the happy path quiet on list rows', () => {
    expect(mergePresentation('notSet')).toBeUndefined();
    expect(mergePresentation(undefined)).toBeUndefined();
    expect(mergeProblem('succeeded')).toBeUndefined();
    expect(mergeProblem('conflicts')?.label).toBe('Merge conflicts');
  });
});
