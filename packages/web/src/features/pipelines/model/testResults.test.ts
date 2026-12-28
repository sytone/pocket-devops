import { describe, expect, it } from 'vitest';
import { hasTestFailures, passRate, testSegments } from './testResults';

describe('testSegments', () => {
  it('shows failures first and keeps a single failure visible among thousands', () => {
    const segments = testSegments({
      totalTests: 3024,
      passedTests: 3022,
      failedTests: 1,
      otherTests: 1,
    });
    expect(segments.map((s) => s.key)).toEqual(['failed', 'other', 'passed']);
    expect(segments[0]?.percent).toBeGreaterThan(1.5);
    expect(segments.reduce((sum, s) => sum + s.percent, 0)).toBeCloseTo(100);
  });

  it('leaves out empty categories and handles no tests', () => {
    expect(
      testSegments({ totalTests: 10, passedTests: 10, failedTests: 0, otherTests: 0 }).map(
        (s) => s.key,
      ),
    ).toEqual(['passed']);
    expect(testSegments({ totalTests: 0, passedTests: 0, failedTests: 0, otherTests: 0 })).toEqual(
      [],
    );
  });
});

describe('passRate', () => {
  it('never rounds a failing run up to 100%', () => {
    expect(passRate({ totalTests: 3024, passedTests: 3023, failedTests: 1, otherTests: 0 })).toBe(
      '99.9%',
    );
    expect(passRate({ totalTests: 10, passedTests: 10, failedTests: 0, otherTests: 0 })).toBe(
      '100%',
    );
    expect(passRate({ totalTests: 0, passedTests: 0, failedTests: 0, otherTests: 0 })).toBe('');
    expect(hasTestFailures({ totalTests: 1, passedTests: 0, failedTests: 1, otherTests: 0 })).toBe(
      true,
    );
  });
});
