import { describe, expect, it } from 'vitest';
import { isSearchable, parseItemNumber, rememberQuery, segmentByRanges } from './query';

describe('parseItemNumber', () => {
  it.each([
    ['1234', 1234],
    ['#1234', 1234],
    ['!77', 77],
    [' 42 ', 42],
  ])('reads %s as %i', (input, expected) => {
    expect(parseItemNumber(input)).toBe(expected);
  });

  it.each(['', '0', 'abc', '12 34', '#', '1234567890', 'v2'])('ignores %j', (input) => {
    expect(parseItemNumber(input)).toBeUndefined();
  });
});

describe('isSearchable', () => {
  it('needs at least two visible characters', () => {
    expect(isSearchable('a')).toBe(false);
    expect(isSearchable(' a ')).toBe(false);
    expect(isSearchable('ab')).toBe(true);
  });
});

describe('rememberQuery', () => {
  it('puts the newest first and removes duplicates regardless of case', () => {
    expect(rememberQuery(['meter', 'invoice'], 'Meter')).toEqual(['Meter', 'invoice']);
  });

  it('replaces entries the new query extends', () => {
    expect(rememberQuery(['check'], 'checkout')).toEqual(['checkout']);
    expect(rememberQuery(['checkout'], 'check')).toEqual(['check', 'checkout']);
  });

  it('ignores too-short queries and caps the list', () => {
    expect(rememberQuery(['a1'], 'x')).toEqual(['a1']);
    const many = Array.from({ length: 12 }, (_, i) => `query-${i}`);
    expect(rememberQuery(many, 'fresh', 5)).toHaveLength(5);
  });
});

describe('segmentByRanges', () => {
  it('marks matched runs', () => {
    expect(segmentByRanges('hello world', [[6, 11]])).toEqual([
      { text: 'hello ', match: false },
      { text: 'world', match: true },
    ]);
  });

  it('copes with unsorted, overlapping and out-of-range ranges', () => {
    expect(
      segmentByRanges('abcdef', [
        [4, 99],
        [0, 2],
        [1, 3],
        [-5, 0],
      ]),
    ).toEqual([
      { text: 'abc', match: true },
      { text: 'd', match: false },
      { text: 'ef', match: true },
    ]);
  });

  it('returns the whole text when nothing matched', () => {
    expect(segmentByRanges('plain', [])).toEqual([{ text: 'plain', match: false }]);
    expect(segmentByRanges('', [[0, 3]])).toEqual([]);
  });
});
