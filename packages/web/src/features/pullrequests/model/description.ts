import { splitLines } from '@/lib/lines';

/** Textareas expose LF only. Keep the original separators on either side of each edit. */
export function editDescription(previous: string, next: string, original: string): string {
  if (next === original.replace(/\r\n?/g, '\n')) return original;
  const endings = previous.match(/\r\n?|\n/g) ?? [];
  const newline = original.match(/\r\n?|\n/)?.[0] ?? '\n';
  const before = splitLines(previous);
  const after = next.split('\n');
  const delta = after.length - before.length;
  let first = 0;
  while (first < Math.min(before.length, after.length) - 1 && before[first] === after[first]) {
    first++;
  }
  let index = 0;
  return next.replace(/\n/g, () => {
    const i = index++;
    if (i < first) return endings[i]!;
    if (i < first + delta) return newline;
    return endings[i - delta]!;
  });
}
