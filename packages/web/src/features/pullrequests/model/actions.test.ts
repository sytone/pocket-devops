import { describe, expect, it } from 'vitest';
import { makeDetail, makePolicy } from '../testing';
import { ACTION_COPY, actionAvailability, hasAnyAction } from './actions';
import { overflowItems, primaryAction } from './actionMenu';

const visible = (
  pr: Parameters<typeof actionAvailability>[0],
  policies?: Parameters<typeof actionAvailability>[1],
) => {
  const availability = actionAvailability(pr, policies);
  return Object.entries(availability)
    .filter(([, entry]) => entry.visible)
    .map(([name]) => name)
    .sort();
};

describe('actionAvailability', () => {
  it('offers the full set on an active pull request', () => {
    expect(visible(makeDetail())).toEqual([
      'abandon',
      'complete',
      'draft',
      'setAutoComplete',
      'vote',
    ]);
  });

  it('offers cancel instead of set when auto-complete is on', () => {
    const names = visible(makeDetail({ hasAutoComplete: true }));
    expect(names).toContain('cancelAutoComplete');
    expect(names).not.toContain('setAutoComplete');
  });

  it('swaps draft for publish on a draft, and blocks completing it with an explanation', () => {
    const availability = actionAvailability(makeDetail({ isDraft: true }));
    expect(availability.publish.visible).toBe(true);
    expect(availability.draft.visible).toBe(false);
    expect(availability.complete.blockedReason).toMatch(/publish/i);
  });

  it('only offers reactivate on an abandoned pull request and nothing on a completed one', () => {
    expect(visible(makeDetail({ status: 'abandoned' }))).toEqual(['reactivate']);
    const completed = actionAvailability(makeDetail({ status: 'completed' }));
    expect(hasAnyAction(completed)).toBe(false);
  });

  it('blocks completing on merge conflicts and says what to do', () => {
    const availability = actionAvailability(makeDetail({ mergeStatus: 'conflicts' }));
    expect(availability.complete.blockedReason).toMatch(/conflicts/i);
    expect(availability.setAutoComplete.blockedReason).toMatch(/conflicts/i);
  });

  it('blocks completing on required checks that have not passed, but still allows auto-complete', () => {
    const availability = actionAvailability(makeDetail(), [
      makePolicy({ status: 'running' }),
      makePolicy({ id: 'p2', status: 'rejected' }),
      makePolicy({ id: 'p3', status: 'approved' }),
    ]);
    expect(availability.complete.blockedReason).toMatch(/2 required checks have not passed/);
    expect(availability.setAutoComplete.blockedReason).toBeUndefined();
  });

  it('does not block on optional, disabled or not-applicable policies', () => {
    const availability = actionAvailability(makeDetail(), [
      makePolicy({ status: 'rejected', isBlocking: false }),
      makePolicy({ id: 'p2', status: 'rejected', isEnabled: false }),
      makePolicy({ id: 'p3', status: 'notApplicable' }),
    ]);
    expect(availability.complete.blockedReason).toBeUndefined();
  });

  it('does not block while policies are still loading', () => {
    expect(actionAvailability(makeDetail(), undefined).complete.blockedReason).toBeUndefined();
  });
});

describe('ACTION_COPY', () => {
  it('has confirmation copy for every simple action and marks abandon as dangerous', () => {
    expect(Object.keys(ACTION_COPY).sort()).toEqual([
      'abandon',
      'cancelAutoComplete',
      'draft',
      'publish',
      'reactivate',
    ]);
    for (const copy of Object.values(ACTION_COPY)) expect(copy.title).toMatch(/\?$/);
    expect(ACTION_COPY.abandon.danger).toBe(true);
  });
});

describe('action menu', () => {
  it('promotes reactivate, then publish, then complete', () => {
    expect(primaryAction(actionAvailability(makeDetail({ status: 'abandoned' })))).toBe(
      'reactivate',
    );
    expect(primaryAction(actionAvailability(makeDetail({ isDraft: true })))).toBe('publish');
    expect(primaryAction(actionAvailability(makeDetail()))).toBe('complete');
    expect(primaryAction(actionAvailability(makeDetail({ status: 'completed' })))).toBeUndefined();
  });

  it('keeps the primary out of the overflow and puts abandon last', () => {
    const availability = actionAvailability(makeDetail());
    const items = overflowItems(availability, primaryAction(availability));
    expect(items.map((item) => item.entry.action)).toEqual(['setAutoComplete', 'draft', 'abandon']);
    expect(items.at(-1)?.entry.danger).toBe(true);
  });

  it('carries the reason an action is blocked', () => {
    const availability = actionAvailability(makeDetail({ mergeStatus: 'conflicts' }));
    const items = overflowItems(availability, undefined);
    expect(items.find((item) => item.entry.action === 'complete')?.blockedReason).toMatch(
      /conflicts/i,
    );
  });

  it('is empty when nothing is available', () => {
    expect(
      overflowItems(actionAvailability(makeDetail({ status: 'completed' })), undefined),
    ).toEqual([]);
  });
});
