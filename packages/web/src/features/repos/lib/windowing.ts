/** Source text is shown in slices so a very large file never turns into tens of thousands of DOM lines at once. */
export const LINE_CHUNK = 1500;
const DEEP_LINK_CONTEXT = 200;

const LINE_BREAK = /\r\n?|\n/g;

/** Files can start with a byte-order mark that would otherwise show up as a stray character. */
export const stripBom = (text: string): string =>
  text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

/** Number of lines as the viewer numbers them: one trailing line break does not add an empty line. */
export function countLines(text: string): number {
  if (!text) return 0;
  return (trimTrailingBreak(text).match(LINE_BREAK)?.length ?? 0) + 1;
}

/** Drops one trailing line break; code viewers number content lines, not the empty string after the last break. */
export const trimTrailingBreak = (text: string): string => text.replace(/(?:\r\n?|\n)$/, '');

export interface TextWindow {
  text: string;
  shownLines: number;
  totalLines: number;
  complete: boolean;
}

/** The first `limit` lines of `text` without splitting the whole string. */
export function takeLines(text: string, limit: number): TextWindow {
  const body = trimTrailingBreak(text);
  const totalLines = countLines(text);
  if (limit >= totalLines)
    return { text: body, shownLines: totalLines, totalLines, complete: true };
  let seen = 0;
  LINE_BREAK.lastIndex = 0;
  for (let match = LINE_BREAK.exec(body); match; match = LINE_BREAK.exec(body)) {
    seen += 1;
    if (seen === limit) {
      return { text: body.slice(0, match.index), shownLines: limit, totalLines, complete: false };
    }
  }
  return { text: body, shownLines: totalLines, totalLines, complete: true };
}

/** How many lines to render first; a deep link makes sure the target line (plus some context) is included. */
export const initialLineLimit = (targetLine?: number): number =>
  Math.max(LINE_CHUNK, targetLine && targetLine > 0 ? targetLine + DEEP_LINK_CONTEXT : 0);

export const nextLineLimit = (current: number, totalLines: number): number =>
  Math.min(totalLines, current + LINE_CHUNK);
