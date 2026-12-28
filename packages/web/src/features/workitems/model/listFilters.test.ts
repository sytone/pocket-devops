import { describe, expect, it } from 'vitest';
import {
  buildMineQuery,
  countActiveFilters,
  isIdQuery,
  oneOf,
  parseScope,
  parseSort,
  parseStateFilter,
  parseView,
  type MineFilters,
} from './listFilters';

const defaults: MineFilters = { scope: 'assignedToMe', state: 'open', sort: 'changed', q: '' };

describe('url value parsing', () => {
  it('falls back to defaults for unknown values', () => {
    expect(parseView('sprint')).toBe('sprint');
    expect(parseView('nope')).toBe('mine');
    expect(parseView(null)).toBe('mine');
    expect(parseScope('createdByMe')).toBe('createdByMe');
    expect(parseScope('x')).toBe('assignedToMe');
    expect(parseStateFilter('closed')).toBe('closed');
    expect(parseStateFilter(undefined)).toBe('open');
    expect(parseSort('priority')).toBe('priority');
    expect(parseSort('')).toBe('changed');
  });

  it('oneOf accepts only listed values', () => {
    expect(oneOf('a', ['a', 'b'] as const, 'b')).toBe('a');
    expect(oneOf('c', ['a', 'b'] as const, 'b')).toBe('b');
  });
});

describe('isIdQuery', () => {
  it('accepts plain and hash-prefixed numbers only', () => {
    expect(isIdQuery('1234')).toBe(true);
    expect(isIdQuery(' #1234 ')).toBe(true);
    expect(isIdQuery('12a')).toBe(false);
    expect(isIdQuery('1234567890')).toBe(false);
    expect(isIdQuery('')).toBe(false);
  });
});

describe('buildMineQuery', () => {
  it('maps filters to the server query and omits empty ones', () => {
    expect(buildMineQuery({ ...defaults, type: 'Bug', q: '  crash ', sort: 'priority' })).toEqual({
      scope: 'assignedToMe',
      stateFilter: 'open',
      types: 'Bug',
      q: 'crash',
      sort: 'priority',
    });
    expect(buildMineQuery(defaults)).toMatchObject({ types: undefined, q: undefined });
  });

  it('turns an id lookup into an everything-everywhere query', () => {
    expect(
      buildMineQuery({ ...defaults, scope: 'createdByMe', state: 'closed', type: 'Bug', q: '#42' }),
    ).toEqual({
      scope: 'all',
      stateFilter: 'all',
      q: '#42',
      sort: 'id',
    });
  });
});

describe('countActiveFilters', () => {
  it('counts the filters that differ from the defaults', () => {
    expect(countActiveFilters(defaults)).toBe(0);
    expect(
      countActiveFilters({ scope: 'following', state: 'all', type: 'Bug', sort: 'id', q: 'x' }),
    ).toBe(5);
    expect(countActiveFilters({ ...defaults, q: '   ' })).toBe(0);
  });
});
