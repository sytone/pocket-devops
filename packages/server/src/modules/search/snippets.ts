import type { CodeSearchSnippet, HighlightedText } from '@pocket/shared';

export interface RawContentMatch {
  charOffset: number;
  length: number;
}

const MAX_LINE_CHARS = 240;
const CONTEXT_BEFORE = 60;

/** Start offset of every line, so a character offset can be turned into a line number. */
function lineStarts(content: string): number[] {
  const starts = [0];
  for (let i = 0; i < content.length; i++) if (content[i] === '\n') starts.push(i + 1);
  return starts;
}

/** Index of the last line that starts at or before `offset`. */
function lineIndexOf(starts: number[], offset: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if ((starts[mid] ?? 0) <= offset) low = mid;
    else high = mid - 1;
  }
  return low;
}

/** Trims a long line around its first match so the match stays visible on a phone. */
function clip(line: string, ranges: [number, number][]): HighlightedText {
  if (line.length <= MAX_LINE_CHARS) return { text: line, ranges };
  const first = ranges[0]?.[0] ?? 0;
  const from = Math.max(0, first - CONTEXT_BEFORE);
  const to = Math.min(line.length, from + MAX_LINE_CHARS);
  const prefix = from > 0 ? '…' : '';
  const suffix = to < line.length ? '…' : '';
  return {
    text: `${prefix}${line.slice(from, to)}${suffix}`,
    ranges: ranges
      .filter(([start, end]) => start >= from && end <= to)
      .map(([start, end]): [number, number] => [
        start - from + prefix.length,
        end - from + prefix.length,
      ]),
  };
}

/**
 * Turns character-offset matches into per-line snippets. The search service reports offsets
 * but no text, so this runs over the file content. Matches on one line share one snippet.
 */
export function snippetsFromMatches(
  content: string,
  matches: RawContentMatch[],
  maxSnippets: number,
): CodeSearchSnippet[] {
  const starts = lineStarts(content);
  const byLine = new Map<number, [number, number][]>();

  for (const match of [...matches].sort((a, b) => a.charOffset - b.charOffset)) {
    if (match.charOffset < 0 || match.charOffset >= content.length) continue;
    const index = lineIndexOf(starts, match.charOffset);
    const lineStart = starts[index] ?? 0;
    const offset = match.charOffset - lineStart;
    const ranges = byLine.get(index) ?? [];
    ranges.push([offset, offset + Math.max(match.length, 1)]);
    byLine.set(index, ranges);
  }

  return [...byLine.entries()].slice(0, maxSnippets).map(([index, ranges]) => {
    const start = starts[index] ?? 0;
    const end = starts[index + 1] ?? content.length;
    const line = content.slice(start, end).replace(/\r?\n$/, '');
    const clippedRanges = ranges.map(([from, to]): [number, number] => [
      from,
      Math.min(to, line.length),
    ]);
    return { line: index + 1, ...clip(line, clippedRanges) };
  });
}

const HIT_TAG = /<\/?highlighthit>/g;

/** Converts the search service's `<highlighthit>` markup into plain text plus ranges. */
export function parseHighlight(markup: string): HighlightedText {
  const ranges: [number, number][] = [];
  let text = '';
  let open: number | undefined;
  let cursor = 0;
  for (const match of markup.matchAll(HIT_TAG)) {
    text += markup.slice(cursor, match.index);
    cursor = match.index + match[0].length;
    if (match[0] === '<highlighthit>') open = text.length;
    else if (open !== undefined) {
      ranges.push([open, text.length]);
      open = undefined;
    }
  }
  text += markup.slice(cursor);
  return { text, ranges };
}
