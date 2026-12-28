import { describe, expect, it } from 'vitest';
import { parseHighlight, snippetsFromMatches } from './snippets';

const content = ['first line', 'const answer = 42;', '', 'return answer + answer;'].join('\n');
const offsetOf = (needle: string, from = 0): number => content.indexOf(needle, from);

describe('snippetsFromMatches', () => {
  it('turns character offsets into numbered lines with ranges relative to the line', () => {
    const snippets = snippetsFromMatches(
      content,
      [{ charOffset: offsetOf('answer'), length: 6 }],
      3,
    );
    expect(snippets).toEqual([{ line: 2, text: 'const answer = 42;', ranges: [[6, 12]] }]);
  });

  it('groups several matches on one line into one snippet', () => {
    const first = offsetOf('answer', offsetOf('return'));
    const second = offsetOf('answer', first + 1);
    const [snippet] = snippetsFromMatches(
      content,
      [
        { charOffset: second, length: 6 },
        { charOffset: first, length: 6 },
      ],
      3,
    );
    expect(snippet?.line).toBe(4);
    expect(snippet?.ranges).toEqual([
      [7, 13],
      [16, 22],
    ]);
  });

  it('caps the number of snippets and ignores offsets outside the file', () => {
    const matches = [
      { charOffset: 0, length: 5 },
      { charOffset: offsetOf('const'), length: 5 },
      { charOffset: offsetOf('return'), length: 6 },
      { charOffset: 9_999, length: 1 },
      { charOffset: -1, length: 1 },
    ];
    expect(snippetsFromMatches(content, matches, 2).map((s) => s.line)).toEqual([1, 2]);
  });

  it('keeps a match visible when a long line has to be trimmed', () => {
    const long = `${'x'.repeat(400)}NEEDLE${'y'.repeat(400)}`;
    const [snippet] = snippetsFromMatches(long, [{ charOffset: 400, length: 6 }], 1);
    expect(snippet?.text.length).toBeLessThanOrEqual(242);
    const [start, end] = snippet?.ranges[0] ?? [0, 0];
    expect(snippet?.text.slice(start, end)).toBe('NEEDLE');
  });

  it('handles Windows line endings', () => {
    const crlf = 'one\r\ntwo needle\r\nthree';
    const [snippet] = snippetsFromMatches(
      crlf,
      [{ charOffset: crlf.indexOf('needle'), length: 6 }],
      1,
    );
    expect(snippet).toEqual({ line: 2, text: 'two needle', ranges: [[4, 10]] });
  });
});

describe('parseHighlight', () => {
  it('strips the markup and reports ranges in the clean text', () => {
    expect(
      parseHighlight(
        'Fix <highlighthit>checkout</highlighthit> and <highlighthit>cart</highlighthit>',
      ),
    ).toEqual({
      text: 'Fix checkout and cart',
      ranges: [
        [4, 12],
        [17, 21],
      ],
    });
  });

  it('passes plain text through and tolerates an unclosed tag', () => {
    expect(parseHighlight('plain')).toEqual({ text: 'plain', ranges: [] });
    expect(parseHighlight('a <highlighthit>b').ranges).toEqual([]);
  });
});
