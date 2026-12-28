import { describe, expect, it } from 'vitest';
import { line, makeDiff, makeThread } from '../testing';
import {
  anchorLine,
  commentTargetForLine,
  formatAnchor,
  groupThreadsForDiff,
  threadsForFile,
} from './anchors';

const diff = makeDiff([
  line('ctx', 10, 10, 'keep'),
  line('del', 11, undefined, 'old'),
  line('add', undefined, 11, 'new'),
  line('add', undefined, 12, 'newer'),
  line('ctx', 12, 13, 'tail'),
]);

const onLine = (id: number, startLine: number, side: 'left' | 'right' = 'right', extra = {}) =>
  makeThread({
    id,
    anchor: { filePath: '/src/meter.ts', startLine, endLine: startLine, side },
    ...extra,
  });

describe('threadsForFile', () => {
  it('matches the path case-insensitively, skips system threads, and sorts oldest first', () => {
    const list = threadsForFile(
      [
        makeThread({
          id: 2,
          publishedDate: '2026-03-02T00:00:00Z',
          anchor: { filePath: '/SRC/Meter.ts', side: 'right' },
        }),
        makeThread({
          id: 1,
          publishedDate: '2026-03-01T00:00:00Z',
          anchor: { filePath: 'src/meter.ts', side: 'right' },
        }),
        makeThread({ id: 3, isSystem: true, anchor: { filePath: '/src/meter.ts', side: 'right' } }),
        makeThread({ id: 4, anchor: { filePath: '/src/other.ts', side: 'right' } }),
      ],
      '/src/meter.ts',
    );
    expect(list.map((thread) => thread.id)).toEqual([1, 2]);
  });
});

describe('groupThreadsForDiff', () => {
  it('draws right-side threads under the new line number', () => {
    const grouped = groupThreadsForDiff([onLine(1, 11)], diff);
    expect(grouped.forLine(line('add', undefined, 11)).map((thread) => thread.id)).toEqual([1]);
    expect(grouped.forLine(line('del', 11, undefined))).toEqual([]);
  });

  it('draws left-side threads under the old line number, on removed and context lines only', () => {
    const grouped = groupThreadsForDiff([onLine(1, 11, 'left')], diff);
    expect(grouped.forLine(line('del', 11, undefined)).map((thread) => thread.id)).toEqual([1]);
    expect(grouped.forLine(line('add', undefined, 11))).toEqual([]);
  });

  it('uses the last line of a multi-line comment', () => {
    const thread = makeThread({
      id: 5,
      anchor: { filePath: '/src/meter.ts', startLine: 11, endLine: 12, side: 'right' },
    });
    const grouped = groupThreadsForDiff([thread], diff);
    expect(grouped.forLine(line('add', undefined, 11))).toEqual([]);
    expect(grouped.forLine(line('add', undefined, 12))).toEqual([thread]);
  });

  it('keeps file-level threads and threads whose line is not in the diff instead of dropping them', () => {
    const fileLevel = makeThread({ id: 2, anchor: { filePath: '/src/meter.ts', side: 'right' } });
    const stray = onLine(3, 99);
    const grouped = groupThreadsForDiff([fileLevel, stray, onLine(4, 12)], diff);
    expect(grouped.fileLevel.map((thread) => thread.id)).toEqual([2]);
    expect(grouped.orphaned.map((thread) => thread.id)).toEqual([3]);
  });

  it('stacks several threads on one line and ignores other files', () => {
    const other = makeThread({
      id: 9,
      anchor: { filePath: '/src/other.ts', startLine: 11, side: 'right' },
    });
    const grouped = groupThreadsForDiff([onLine(1, 11), onLine(2, 11), other], diff);
    expect(grouped.forLine(line('add', undefined, 11)).map((thread) => thread.id)).toEqual([1, 2]);
  });

  it('returns the same empty list for lines without threads', () => {
    const grouped = groupThreadsForDiff([], diff);
    expect(grouped.forLine(line('ctx', 10, 10))).toBe(grouped.forLine(line('add', undefined, 12)));
  });
});

describe('commentTargetForLine', () => {
  it('targets the new line number and refuses deleted lines', () => {
    expect(commentTargetForLine(line('add', undefined, 11))).toEqual({ line: 11, side: 'right' });
    expect(commentTargetForLine(line('ctx', 10, 10))).toEqual({ line: 10, side: 'right' });
    expect(commentTargetForLine(line('del', 11, undefined))).toBeUndefined();
  });
});

describe('anchor wording', () => {
  it('reads the end line first and describes ranges and the old side', () => {
    expect(anchorLine({ filePath: 'a', startLine: 3, endLine: 5, side: 'right' })).toBe(5);
    expect(formatAnchor({ filePath: 'a', startLine: 13, endLine: 13, side: 'right' })).toBe(
      'Line 13',
    );
    expect(formatAnchor({ filePath: 'a', startLine: 13, endLine: 15, side: 'right' })).toBe(
      'Lines 13\u201315',
    );
    expect(formatAnchor({ filePath: 'a', startLine: 4, side: 'left' })).toBe('Line 4 (before)');
    expect(formatAnchor({ filePath: 'a', side: 'right' })).toBe('File');
  });
});
