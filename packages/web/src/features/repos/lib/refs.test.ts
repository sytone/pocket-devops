import { describe, expect, it } from 'vitest';
import type { RefInfo } from '@pocket/shared';
import { commitFromQuery, isRefListCapped, orderRefs, sameSelection } from './refs';

const ref = (name: string, isDefault = false): RefInfo => ({
  name,
  fullName: `refs/heads/${name}`,
  objectId: name,
  isDefault,
});

describe('orderRefs', () => {
  it('puts the default branch first and keeps the rest in order', () => {
    expect(orderRefs([ref('a'), ref('b'), ref('main', true), ref('c')]).map((r) => r.name)).toEqual(
      ['main', 'a', 'b', 'c'],
    );
  });
});

describe('isRefListCapped', () => {
  it('flags a full page', () => {
    expect(isRefListCapped(100)).toBe(true);
    expect(isRefListCapped(101)).toBe(true);
    expect(isRefListCapped(99)).toBe(false);
  });
});

describe('commitFromQuery', () => {
  const sha = 'ABCDEF0123456789abcdef0123456789ABCDEF01';
  it('accepts only a full sha', () => {
    expect(commitFromQuery(` ${sha} `)).toEqual({ kind: 'commit', name: sha.toLowerCase() });
    expect(commitFromQuery('abcdef01')).toBeUndefined();
    expect(commitFromQuery('main')).toBeUndefined();
  });
});

describe('sameSelection', () => {
  it('compares kind and name, treating no selection as equal', () => {
    expect(sameSelection(undefined, undefined)).toBe(true);
    expect(sameSelection({ kind: 'branch', name: 'a' }, { kind: 'branch', name: 'a' })).toBe(true);
    expect(sameSelection({ kind: 'branch', name: 'a' }, { kind: 'tag', name: 'a' })).toBe(false);
    expect(sameSelection({ kind: 'branch', name: 'a' }, undefined)).toBe(false);
  });
});
