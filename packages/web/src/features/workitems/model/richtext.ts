import { textToHtml } from '@pocket/shared';
import { isSimpleHtml } from '@/lib/html';

const BLOCK_TAGS = new Set(['DIV', 'P']);

/** True when the text can be edited as plain text without losing formatting (empty counts as editable). */
export function isPlainEditable(html: string | undefined): boolean {
  return !html || html.trim() === '' || isSimpleHtml(html);
}

/**
 * Plain text for editing simple Azure DevOps HTML: `<div>`/`<p>` blocks and `<br>` become line
 * breaks and entities are decoded. Unlike the preview helper in lib/html this keeps the line structure.
 */
export function simpleHtmlToText(html: string | undefined): string {
  if (!html) return '';
  const template = document.createElement('template');
  template.innerHTML = html;

  let out = '';
  const atLineStart = () => out === '' || out.endsWith('\n');
  const endLine = () => {
    if (!atLineStart()) out += '\n';
  };
  const walk = (parent: Node) => {
    parent.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = (node.textContent ?? '').replace(/\s+/g, ' ');
        out += atLineStart() ? text.trimStart() : text;
      } else if (node.nodeName === 'BR') {
        out += '\n';
      } else if (BLOCK_TAGS.has(node.nodeName)) {
        endLine();
        walk(node);
        endLine();
      } else {
        walk(node);
      }
    });
  };
  walk(template.content);
  return out.replace(/[ \t]+\n/g, '\n').replace(/\s+$/, '');
}

/** HTML for text typed in the plain editor; an empty text clears the field. */
export function textToFieldHtml(text: string): string {
  return text.trim() === '' ? '' : textToHtml(text);
}

/** True when saving `text` would not change what `html` already says. */
export function isUnchangedText(html: string | undefined, text: string): boolean {
  return simpleHtmlToText(html) === text.replace(/\r\n?/g, '\n').replace(/\s+$/, '');
}
