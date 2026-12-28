import { describe, expect, it } from 'vitest';
import { escapeForHtml, splitHighlightedHtml, splitLines } from './lines';

describe('splitLines', () => {
  it('normalises Windows and old Mac line endings', () => {
    expect(splitLines('a\r\nb\rc\nd')).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('escapeForHtml', () => {
  it('escapes markup so file content cannot inject elements', () => {
    expect(escapeForHtml('<img src=x onerror="a&b">')).toBe(
      '&lt;img src=x onerror=&quot;a&amp;b&quot;&gt;',
    );
  });
});

describe('splitHighlightedHtml', () => {
  it('keeps a multi-line token valid on every line', () => {
    const html = '<span class="hljs-comment">/* one\ntwo\nthree */</span>\ncode';
    expect(splitHighlightedHtml(html)).toEqual([
      '<span class="hljs-comment">/* one</span>',
      '<span class="hljs-comment">two</span>',
      '<span class="hljs-comment">three */</span>',
      'code',
    ]);
  });

  it('handles nested spans', () => {
    const html = '<span class="a">x <span class="b">y\nz</span> w</span>';
    expect(splitHighlightedHtml(html)).toEqual([
      '<span class="a">x <span class="b">y</span></span>',
      '<span class="a"><span class="b">z</span> w</span>',
    ]);
  });

  it('keeps blank lines', () => {
    expect(splitHighlightedHtml('a\n\nb')).toEqual(['a', '', 'b']);
  });
});
