export type SearchScope = 'workitems' | 'code' | 'prs';

export const SEARCH_SCOPES: readonly SearchScope[] = ['workitems', 'code', 'prs'];

export const MIN_QUERY_LENGTH = 2;

/** A query that is just a number ("1234", "#1234", "!1234") means "open that item". */
export function parseItemNumber(query: string): number | undefined {
  const match = /^[#!]?(\d{1,9})$/.exec(query.trim());
  if (!match) return undefined;
  const id = Number(match[1]);
  return id > 0 ? id : undefined;
}

export const isSearchable = (query: string): boolean => query.trim().length >= MIN_QUERY_LENGTH;

const MAX_RECENT = 8;

/**
 * Adds a query to the front of the recent list. Entries the new query merely extends
 * ("check" then "checkout") are replaced, so typing a word does not leave a trail of prefixes.
 */
export function rememberQuery(
  recent: readonly string[],
  query: string,
  max = MAX_RECENT,
): string[] {
  const next = query.trim();
  if (!isSearchable(next)) return [...recent];
  const lower = next.toLowerCase();
  const kept = recent.filter((entry) => {
    const other = entry.toLowerCase();
    return other !== lower && !lower.startsWith(other);
  });
  return [next, ...kept].slice(0, max);
}

export interface TextSegment {
  text: string;
  match: boolean;
}

/** Splits text into plain and matched runs. Ranges are [start, end) and may be unsorted, overlapping or out of bounds. */
export function segmentByRanges(
  text: string,
  ranges: readonly (readonly [number, number])[],
): TextSegment[] {
  const merged: [number, number][] = [];
  const clamped = ranges
    .map(([start, end]): [number, number] => [Math.max(0, start), Math.min(text.length, end)])
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);

  for (const [start, end] of clamped) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) segments.push({ text: text.slice(cursor, start), match: false });
    segments.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false });
  return segments;
}
