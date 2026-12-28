import { describe, expect, it } from 'vitest';
import { makeDetail, makePolicy, makeReviewer, makeThread } from '../testing';
import { assessReadiness } from './readiness';

describe('assessReadiness', () => {
  it('has nothing to say about a pull request that is no longer active', () => {
    expect(assessReadiness(makeDetail({ status: 'completed' }))).toBeUndefined();
    expect(assessReadiness(makeDetail({ status: 'abandoned' }))).toBeUndefined();
  });

  it('is ready when merging is clean, someone approved, checks passed and comments are resolved', () => {
    const readiness = assessReadiness(
      makeDetail({ reviewers: [makeReviewer({ vote: 10 })] }),
      [makePolicy()],
      [makeThread({ status: 'fixed' })],
    );
    expect(readiness?.title).toBe('Ready to complete');
    expect(readiness?.tone).toBe('success');
  });

  it('needs attention for conflicts, failed checks or a rejection, and links to the tab that explains it', () => {
    const readiness = assessReadiness(makeDetail({ mergeStatus: 'conflicts' }), [
      makePolicy({ status: 'rejected' }),
    ]);
    expect(readiness?.title).toBe('Needs attention');
    expect(readiness?.items.find((item) => item.key === 'failed')?.target).toBe('checks');

    const rejected = assessReadiness(makeDetail({ reviewers: [makeReviewer({ vote: -10 })] }));
    expect(rejected?.tone).toBe('danger');
  });

  it('is not ready while checks run, comments are open or it is a draft', () => {
    expect(assessReadiness(makeDetail(), [makePolicy({ status: 'running' })])?.title).toBe(
      'Not ready to complete',
    );
    const open = assessReadiness(
      makeDetail(),
      [],
      [makeThread(), makeThread({ id: 2, isSystem: true })],
    );
    expect(open?.items.find((item) => item.key === 'threads')?.label).toBe('1 unresolved comment');
    expect(open?.tone).toBe('warning');
    expect(assessReadiness(makeDetail({ isDraft: true }))?.items[0]?.key).toBe('draft');
  });

  it('skips what has not loaded instead of guessing', () => {
    const keys = assessReadiness(makeDetail())?.items.map((item) => item.key);
    expect(keys).toEqual(['merge']);
  });
});
