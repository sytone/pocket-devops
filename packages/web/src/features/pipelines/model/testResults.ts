import type { Tone } from '@pocket/shared';

export interface TestCounts {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  otherTests: number;
}

export interface TestSegment {
  key: 'passed' | 'failed' | 'other';
  label: string;
  count: number;
  tone: Tone;
  /** Share of the bar, widened so that a handful of failures among thousands stays visible. */
  percent: number;
}

const MIN_VISIBLE_PERCENT = 2;

/** Bar segments in reading order (failures first). Empty categories are left out. */
export function testSegments(counts: TestCounts): TestSegment[] {
  const total = counts.totalTests;
  if (total <= 0) return [];
  const all: Omit<TestSegment, 'percent'>[] = [
    { key: 'failed', label: 'Failed', count: counts.failedTests, tone: 'danger' },
    { key: 'other', label: 'Other', count: counts.otherTests, tone: 'warning' },
    { key: 'passed', label: 'Passed', count: counts.passedTests, tone: 'success' },
  ];
  const present = all.filter((s) => s.count > 0);
  const raw = present.map((s) => Math.max((s.count / total) * 100, MIN_VISIBLE_PERCENT));
  const sum = raw.reduce((a, b) => a + b, 0);
  return present.map((s, i) => ({ ...s, percent: ((raw[i] ?? 0) / sum) * 100 }));
}

/** "99.9%": rounded down so a single failure never reads as 100%. */
export function passRate(counts: TestCounts): string {
  if (counts.totalTests <= 0) return '';
  const rate = Math.floor((counts.passedTests / counts.totalTests) * 1000) / 10;
  return `${Number.isInteger(rate) ? rate.toFixed(0) : rate.toFixed(1)}%`;
}

export const hasTestFailures = (counts: TestCounts): boolean => counts.failedTests > 0;
