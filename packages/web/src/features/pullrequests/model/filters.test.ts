import { describe, expect, it } from 'vitest';
import {
  asRole,
  asStatus,
  emptyCopy,
  hasNarrowingFilters,
  isReviewQueue,
  toListQuery,
  type ListFilters,
} from './filters';

const base: ListFilters = { role: 'any', status: 'active' };

describe('filter parsing', () => {
  it('falls back to the default for unknown values', () => {
    expect(asRole('reviewingMe')).toBe('reviewingMe');
    expect(asRole('nope')).toBe('any');
    expect(asRole(undefined)).toBe('any');
    expect(asStatus('completed')).toBe('completed');
    expect(asStatus('bogus')).toBe('active');
  });
});

describe('toListQuery', () => {
  it('trims the search and leaves out empty parts', () => {
    expect(toListQuery({ ...base, q: '  fix  ', repo: undefined })).toEqual({
      status: 'active',
      role: 'any',
      q: 'fix',
      limit: 30,
    });
  });
});

describe('hasNarrowingFilters', () => {
  it('is false only for the default view', () => {
    expect(hasNarrowingFilters(base)).toBe(false);
    expect(hasNarrowingFilters({ ...base, role: 'createdByMe' })).toBe(true);
    expect(hasNarrowingFilters({ ...base, status: 'all' })).toBe(true);
    expect(hasNarrowingFilters({ ...base, repo: 'x' })).toBe(true);
    expect(hasNarrowingFilters({ ...base, q: ' ' })).toBe(false);
  });
});

describe('emptyCopy', () => {
  it('tells a reviewer with nothing pending they are all caught up', () => {
    const filters: ListFilters = { role: 'reviewingMe', status: 'active' };
    expect(isReviewQueue(filters)).toBe(true);
    expect(emptyCopy(filters).title).toBe("You're all caught up");
  });

  it('does not claim "all caught up" once other filters are involved', () => {
    expect(isReviewQueue({ role: 'reviewingMe', status: 'completed' })).toBe(false);
    expect(emptyCopy({ role: 'reviewingMe', status: 'active', repo: 'x' }).title).toBe(
      'No pull requests',
    );
  });

  it('explains an empty search and the plain empty list', () => {
    expect(emptyCopy({ ...base, q: 'zzz' }).title).toBe('No matches');
    expect(emptyCopy(base).title).toBe('No active pull requests');
  });
});
