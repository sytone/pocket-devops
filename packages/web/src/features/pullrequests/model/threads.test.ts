import { describe, expect, it } from 'vitest';
import { makeComment, makeThread } from '../testing';
import {
  asThreadFilter,
  countThreads,
  countThreadsByFile,
  filterThreads,
  isResolved,
  quickThreadAction,
  rootCommentId,
  threadStatusToast,
} from './threads';

const threads = [
  makeThread({ id: 3, status: 'active', publishedDate: '2026-03-03T00:00:00Z' }),
  makeThread({ id: 1, status: 'fixed', publishedDate: '2026-03-01T00:00:00Z' }),
  makeThread({ id: 2, status: 'wontFix', publishedDate: '2026-03-02T00:00:00Z' }),
  makeThread({ id: 4, status: 'active', isSystem: true, publishedDate: '2026-03-04T00:00:00Z' }),
  makeThread({ id: 5, status: 'pending', publishedDate: '2026-03-05T00:00:00Z' }),
];

describe('thread status', () => {
  it('treats fixed, wontFix, closed and byDesign as resolved', () => {
    expect(
      ['fixed', 'wontFix', 'closed', 'byDesign'].every((status) => isResolved(status as never)),
    ).toBe(true);
    expect(isResolved('active')).toBe(false);
    expect(isResolved('pending')).toBe(false);
  });

  it('offers one tap to resolve an open thread and one to reactivate a closed one', () => {
    expect(quickThreadAction('active')).toEqual({ status: 'fixed', label: 'Resolve' });
    expect(quickThreadAction('wontFix')).toEqual({ status: 'active', label: 'Reactivate' });
  });

  it('words the toast', () => {
    expect(threadStatusToast('fixed')).toBe('Thread resolved.');
    expect(threadStatusToast('wontFix')).toBe("Marked as won't fix.");
  });
});

describe('asThreadFilter', () => {
  it('accepts the known filters and defaults to active', () => {
    expect(asThreadFilter('resolved')).toBe('resolved');
    expect(asThreadFilter('all')).toBe('all');
    expect(asThreadFilter('nonsense')).toBe('active');
    expect(asThreadFilter(undefined)).toBe('active');
  });
});

describe('countThreads', () => {
  it('never counts system activity', () => {
    expect(countThreads(threads)).toEqual({ active: 2, resolved: 2, all: 4 });
  });
});

describe('filterThreads', () => {
  const ids = (list: ReturnType<typeof filterThreads>) => list.map((thread) => thread.id);

  it('shows unresolved conversation by default, oldest first', () => {
    expect(ids(filterThreads(threads, 'active', false))).toEqual([3, 5]);
  });

  it('filters resolved and all', () => {
    expect(ids(filterThreads(threads, 'resolved', false))).toEqual([1, 2]);
    expect(ids(filterThreads(threads, 'all', false))).toEqual([1, 2, 3, 5]);
  });

  it('adds system threads only when asked, whatever the filter', () => {
    expect(ids(filterThreads(threads, 'resolved', true))).toEqual([1, 2, 4]);
  });

  it('does not reorder the input', () => {
    const copy = [...threads];
    filterThreads(threads, 'all', true);
    expect(threads).toEqual(copy);
  });
});

describe('rootCommentId', () => {
  it('replies attach to the first comment', () => {
    const thread = makeThread({
      comments: [makeComment({ id: 7 }), makeComment({ id: 8, parentCommentId: 7 })],
    });
    expect(rootCommentId(thread)).toBe(7);
    expect(rootCommentId({ comments: [] })).toBeUndefined();
  });
});

describe('countThreadsByFile', () => {
  it('counts conversation threads per normalized path', () => {
    const anchored = [
      makeThread({ id: 1, anchor: { filePath: '/src/A.ts', startLine: 1, side: 'right' } }),
      makeThread({
        id: 2,
        status: 'fixed',
        anchor: { filePath: '/src/a.ts', startLine: 4, side: 'right' },
      }),
      makeThread({ id: 3, isSystem: true, anchor: { filePath: '/src/a.ts', side: 'right' } }),
      makeThread({ id: 4 }),
    ];
    const counts = countThreadsByFile(anchored);
    expect(counts.get('/src/a.ts')).toEqual({ active: 1, total: 2 });
    expect(counts.size).toBe(1);
  });
});
