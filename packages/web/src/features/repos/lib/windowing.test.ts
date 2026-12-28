import { describe, expect, it } from 'vitest';
import {
  LINE_CHUNK,
  countLines,
  initialLineLimit,
  nextLineLimit,
  stripBom,
  takeLines,
  trimTrailingBreak,
} from './windowing';

describe('stripBom', () => {
  it('removes a leading byte-order mark only', () => {
    expect(stripBom('\uFEFFhello')).toBe('hello');
    expect(stripBom('hello\uFEFF')).toBe('hello\uFEFF');
  });
});

describe('countLines', () => {
  it('counts content lines', () => {
    expect(countLines('')).toBe(0);
    expect(countLines('a')).toBe(1);
    expect(countLines('a\nb')).toBe(2);
    expect(countLines('a\nb\n')).toBe(2);
    expect(countLines('a\r\nb\r\n')).toBe(2);
    expect(countLines('a\n\n')).toBe(2);
    expect(countLines('\n')).toBe(1);
  });
});

describe('trimTrailingBreak', () => {
  it('drops exactly one trailing break', () => {
    expect(trimTrailingBreak('a\n\n')).toBe('a\n');
    expect(trimTrailingBreak('a\r\n')).toBe('a');
  });
});

describe('takeLines', () => {
  const text = 'one\ntwo\nthree\nfour\n';

  it('returns everything when the limit covers the file', () => {
    expect(takeLines(text, 10)).toEqual({
      text: 'one\ntwo\nthree\nfour',
      shownLines: 4,
      totalLines: 4,
      complete: true,
    });
  });

  it('cuts after the requested number of lines', () => {
    expect(takeLines(text, 2)).toEqual({
      text: 'one\ntwo',
      shownLines: 2,
      totalLines: 4,
      complete: false,
    });
  });

  it('handles windows-style breaks and an empty file', () => {
    expect(takeLines('a\r\nb\r\nc', 1).text).toBe('a');
    expect(takeLines('', 5)).toEqual({ text: '', shownLines: 0, totalLines: 0, complete: true });
  });

  it('keeps blank lines inside the window', () => {
    expect(takeLines('a\n\nb\nc', 3).text).toBe('a\n\nb');
  });
});

describe('limits', () => {
  it('starts at one chunk, or far enough to include a deep-linked line', () => {
    expect(initialLineLimit()).toBe(LINE_CHUNK);
    expect(initialLineLimit(10)).toBe(LINE_CHUNK);
    expect(initialLineLimit(5000)).toBe(5200);
  });

  it('grows one chunk at a time without passing the end', () => {
    expect(nextLineLimit(LINE_CHUNK, 10_000)).toBe(LINE_CHUNK * 2);
    expect(nextLineLimit(LINE_CHUNK, 1600)).toBe(1600);
  });
});
