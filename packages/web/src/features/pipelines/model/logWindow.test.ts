import type { LogChunk } from '@pocket/shared';
import { describe, expect, it } from 'vitest';
import {
  dropEarliest,
  earlierRange,
  firstErrorLine,
  hasEarlier,
  hasLater,
  initialScroll,
  laterRange,
  mergeChunk,
  planForStatus,
  tailStart,
  type LogWindow,
} from './logWindow';

const chunk = (startLine: number, count: number, totalLines: number): LogChunk => ({
  logId: 1,
  startLine,
  endLine: startLine + count - 1,
  totalLines,
  lines: Array.from({ length: count }, (_, i) => `line ${startLine + i}`),
  hasMore: startLine + count - 1 < totalLines,
});

const win = (first: number, count: number, total: number): LogWindow => ({
  first,
  total,
  lines: Array.from({ length: count }, (_, i) => `line ${first + i}`),
});

describe('planForStatus', () => {
  it('jumps to the error for a failed step', () => {
    expect(planForStatus('failed')).toEqual({ start: 'tail', focusError: true, live: false });
  });

  it('tails and follows a running step', () => {
    expect(planForStatus('running')).toEqual({ start: 'tail', focusError: false, live: true });
  });

  it('starts at the top otherwise', () => {
    expect(planForStatus('succeeded').start).toBe('top');
    expect(planForStatus(undefined).start).toBe('top');
  });
});

describe('window bounds', () => {
  it('knows what is missing on each side', () => {
    const w = win(501, 500, 2000);
    expect(hasEarlier(w)).toBe(true);
    expect(hasLater(w)).toBe(true);
    expect(hasEarlier(win(1, 10, 10))).toBe(false);
    expect(hasLater(win(1, 10, 10))).toBe(false);
  });

  it('computes the tail start without going below one', () => {
    expect(tailStart(2000, 500)).toBe(1501);
    expect(tailStart(30, 500)).toBe(1);
  });

  it('asks for the lines just before and after the window', () => {
    expect(earlierRange(win(501, 500, 2000), 500)).toEqual({ start: 1, end: 500, limit: 500 });
    expect(earlierRange(win(101, 50, 2000), 500)).toEqual({ start: 1, end: 100, limit: 500 });
    expect(earlierRange(win(1, 10, 10))).toBeUndefined();
    expect(laterRange(win(1, 500, 2000), 500)).toEqual({ start: 501, limit: 500 });
  });
});

describe('mergeChunk', () => {
  it('starts a window from the first chunk', () => {
    expect(mergeChunk(undefined, chunk(1, 3, 10))).toEqual(win(1, 3, 10));
  });

  it('appends the following lines', () => {
    const merged = mergeChunk(win(1, 3, 10), chunk(4, 3, 10));
    expect(merged.first).toBe(1);
    expect(merged.lines).toEqual(['line 1', 'line 2', 'line 3', 'line 4', 'line 5', 'line 6']);
  });

  it('prepends the earlier lines', () => {
    const merged = mergeChunk(win(4, 3, 10), chunk(1, 3, 10));
    expect(merged.first).toBe(1);
    expect(merged.lines).toHaveLength(6);
    expect(merged.lines[0]).toBe('line 1');
  });

  it('prefers fresh lines in an overlap and grows the total', () => {
    const fresh = { ...chunk(3, 3, 12), lines: ['new 3', 'new 4', 'new 5'] };
    const merged = mergeChunk(win(1, 4, 10), fresh);
    expect(merged.lines).toEqual(['line 1', 'line 2', 'new 3', 'new 4', 'new 5']);
    expect(merged.total).toBe(12);
  });

  it('replaces the window when the chunk cannot connect', () => {
    expect(mergeChunk(win(1, 3, 100), chunk(90, 3, 100))).toEqual(win(90, 3, 100));
  });

  it('only updates the total for an empty chunk', () => {
    const empty: LogChunk = {
      logId: 1,
      startLine: 4,
      endLine: 3,
      totalLines: 9,
      lines: [],
      hasMore: false,
    };
    expect(mergeChunk(win(1, 3, 3), empty)).toEqual({ ...win(1, 3, 3), total: 9 });
  });
});

describe('dropEarliest', () => {
  it('trims from the front and moves the first line number', () => {
    const trimmed = dropEarliest(win(1, 10, 10), 4);
    expect(trimmed.first).toBe(7);
    expect(trimmed.lines).toEqual(['line 7', 'line 8', 'line 9', 'line 10']);
  });

  it('leaves a small window alone', () => {
    const w = win(1, 3, 3);
    expect(dropEarliest(w, 10)).toBe(w);
  });
});

describe('firstErrorLine', () => {
  const at = (lines: string[], first = 1): LogWindow => ({ first, lines, total: lines.length });

  it('finds the ##[error] marker with its absolute line number', () => {
    expect(
      firstErrorLine(
        at(['ok', '2026-03-04T10:00:00.0000000Z ##[error]Boom', '##[error]Later'], 40),
      ),
    ).toBe(41);
  });

  it('falls back to plain ERROR lines', () => {
    expect(firstErrorLine(at(['fine', 'ERROR: something broke', 'tail']))).toBe(2);
    expect(firstErrorLine(at(['fatal: not a repo']))).toBe(1);
  });

  it('ignores warnings and ordinary text', () => {
    expect(firstErrorLine(at(['##[warning]careful', 'no errors found']))).toBeUndefined();
  });
});

describe('initialScroll', () => {
  it('targets the first error for a failed step, else the end', () => {
    const plan = planForStatus('failed');
    expect(initialScroll(plan, { first: 1, total: 2, lines: ['ok', '##[error]x'] })).toEqual({
      kind: 'line',
      line: 2,
    });
    expect(initialScroll(plan, { first: 1, total: 1, lines: ['ok'] })).toEqual({ kind: 'end' });
  });

  it('follows the tail of a running step and starts at the top of a finished one', () => {
    const w = { first: 1, total: 1, lines: ['x'] };
    expect(initialScroll(planForStatus('running'), w)).toEqual({ kind: 'end' });
    expect(initialScroll(planForStatus('succeeded'), w)).toEqual({ kind: 'top' });
  });
});
