/** Pure helpers for turning source text into per-line HTML. Free of highlight.js so they stay cheap to import and test. */

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export const escapeForHtml = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);

export const splitLines = (text: string): string[] => text.replace(/\r\n?/g, '\n').split('\n');

/**
 * Splits highlight.js output into one HTML string per line. A token that spans lines (block
 * comment, template string) is closed at the end of each line and reopened on the next, so every
 * line is valid HTML on its own.
 */
export function splitHighlightedHtml(html: string): string[] {
  const lines: string[] = [];
  const open: string[] = [];
  let current = '';

  const flush = () => {
    lines.push(current + '</span>'.repeat(open.length));
    current = open.join('');
  };

  for (const part of html.split(/(<span[^>]*>|<\/span>|\n)/)) {
    if (part === '') continue;
    if (part === '\n') flush();
    else if (part === '</span>') {
      open.pop();
      current += part;
    } else if (part.startsWith('<span')) {
      open.push(part);
      current += part;
    } else {
      current += part;
    }
  }
  lines.push(current + '</span>'.repeat(open.length));
  return lines;
}
