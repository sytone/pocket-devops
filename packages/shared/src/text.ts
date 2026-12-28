const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);

/**
 * Converts plain text typed on a phone into the minimal HTML Azure DevOps expects for rich
 * text fields: paragraphs for blank-line separated blocks, <br> for single newlines.
 */
export function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n{2,}/)
    .map((block) => `<div>${escapeHtml(block).replace(/\n/g, '<br>')}</div>`)
    .join('');
}
