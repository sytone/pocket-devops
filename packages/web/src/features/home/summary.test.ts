import { describe, expect, it } from 'vitest';
import { countLabel, firstNameOf, greetingFor } from './summary';

const at = (hour: number) => new Date(2026, 0, 5, hour, 30);

describe('greetingFor', () => {
  it.each([
    [2, 'Working late'],
    [8, 'Good morning'],
    [12, 'Good afternoon'],
    [17, 'Good afternoon'],
    [18, 'Good evening'],
    [23, 'Good evening'],
  ])('at %i:30 says %s', (hour, expected) => {
    expect(greetingFor(at(hour))).toBe(expected);
  });
});

describe('firstNameOf', () => {
  it('handles both name orders', () => {
    expect(firstNameOf('Avery Smith')).toBe('Avery');
    expect(firstNameOf('Smith, Avery')).toBe('Avery');
    expect(firstNameOf('  Ada  ')).toBe('Ada');
  });

  it('returns undefined when there is no usable name', () => {
    expect(firstNameOf(undefined)).toBeUndefined();
    expect(firstNameOf('   ')).toBeUndefined();
  });
});

describe('countLabel', () => {
  it('prefers the server total', () => {
    expect(countLabel({ items: [1, 2], total: 14, hasNextPage: true })).toBe('14');
  });

  it('marks a truncated count with a plus', () => {
    expect(countLabel({ items: [1, 2, 3], hasNextPage: true })).toBe('3+');
    expect(countLabel({ items: [1, 2, 3], hasNextPage: false })).toBe('3');
  });
});
