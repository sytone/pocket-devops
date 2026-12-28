import { describe, expect, it } from 'vitest';
import { diffTexts } from './git-diff.service';

describe('diffTexts', () => {
  it('numbers added, removed and context lines from both sides', () => {
    const result = diffTexts('a\nb\nc\nd\n', 'a\nB\nc\nd\ne\n');
    expect(result).toBeDefined();
    expect(result?.additions).toBe(2);
    expect(result?.deletions).toBe(1);

    const lines = result?.hunks.flatMap((h) => h.lines) ?? [];
    expect(lines).toContainEqual({ type: 'del', text: 'b', oldNumber: 2 });
    expect(lines).toContainEqual({ type: 'add', text: 'B', newNumber: 2 });
    expect(lines).toContainEqual({ type: 'ctx', text: 'a', oldNumber: 1, newNumber: 1 });
    expect(lines).toContainEqual({ type: 'add', text: 'e', newNumber: 5 });
  });

  it('is empty when nothing changed', () => {
    expect(diffTexts('same\n', 'same\n')).toEqual({ hunks: [], additions: 0, deletions: 0 });
  });

  it('treats an added file as all additions', () => {
    const result = diffTexts('', 'x\ny\n');
    expect(result?.additions).toBe(2);
    expect(result?.deletions).toBe(0);
    expect(result?.hunks[0]).toMatchObject({ oldLines: 0, newStart: 1, newLines: 2 });
  });

  it('ignores the "no newline at end of file" marker', () => {
    const lines = diffTexts('a', 'a\nb')?.hunks.flatMap((h) => h.lines) ?? [];
    expect(lines.some((l) => l.text.startsWith('No newline'))).toBe(false);
  });

  it('gives up on pathological diffs instead of hanging', () => {
    const left = Array.from({ length: 6_000 }, (_, i) => `left-${i}`).join('\n');
    const right = Array.from({ length: 6_000 }, (_, i) => `right-${i}`).join('\n');
    expect(diffTexts(left, right)).toBeUndefined();
  });
});
