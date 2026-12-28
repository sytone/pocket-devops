import { describe, expect, it } from 'vitest';
import {
  baseName,
  dirName,
  formatBytes,
  formatDuration,
  hueFromString,
  initials,
  pluralize,
  timeAgo,
} from './format';

const NOW = Date.parse('2026-06-15T12:00:00Z');

describe('timeAgo', () => {
  it('uses coarse relative units for recent times', () => {
    expect(timeAgo('2026-06-15T11:59:40Z', NOW)).toBe('just now');
    expect(timeAgo('2026-06-15T11:45:00Z', NOW)).toBe('15m ago');
    expect(timeAgo('2026-06-15T09:00:00Z', NOW)).toBe('3h ago');
    expect(timeAgo('2026-06-12T12:00:00Z', NOW)).toBe('3d ago');
  });

  it('returns an empty string for missing or invalid input', () => {
    expect(timeAgo(undefined, NOW)).toBe('');
    expect(timeAgo('not a date', NOW)).toBe('');
  });
});

describe('formatDuration', () => {
  it('formats across magnitudes', () => {
    expect(formatDuration(400)).toBe('<1s');
    expect(formatDuration(12_000)).toBe('12s');
    expect(formatDuration(245_000)).toBe('4m 05s');
    expect(formatDuration(3_600_000)).toBe('1h');
    expect(formatDuration(5_000_000)).toBe('1h 23m');
  });

  it('ignores impossible values', () => {
    expect(formatDuration(-1)).toBe('');
    expect(formatDuration(undefined)).toBe('');
  });
});

describe('formatBytes', () => {
  it('scales units', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(58 * 1024 ** 3)).toBe('58.0 GB');
  });
});

describe('names and paths', () => {
  it('derives initials', () => {
    expect(initials('Avery Smith')).toBe('AS');
    expect(initials('svc.build-agent')).toBe('SA');
    expect(initials('')).toBe('?');
  });

  it('is stable for hue', () => {
    expect(hueFromString('abc')).toBe(hueFromString('abc'));
    expect(hueFromString('abc')).toBeLessThan(360);
  });

  it('splits paths', () => {
    expect(baseName('/src/app/main.ts')).toBe('main.ts');
    expect(dirName('/src/app/main.ts')).toBe('src/app');
    expect(dirName('/main.ts')).toBe('');
  });

  it('pluralises', () => {
    expect(pluralize(1, 'commit')).toBe('1 commit');
    expect(pluralize(2, 'commit')).toBe('2 commits');
  });
});
