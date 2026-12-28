import { Check, Copy, WrapText } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cx } from '@/lib/cx';
import { escapeForHtml, splitLines } from '@/lib/lines';
import { useHighlighter } from '@/lib/use-highlighter';
import { IconButton } from './Button';
import styles from './CodeBlock.module.css';

/** Above this size highlighting is skipped; a phone should stay responsive. */
const HIGHLIGHT_LIMIT_CHARS = 250_000;

interface CodeBlockProps {
  code: string;
  language?: string;
  /** 1-based line to emphasise and scroll to (deep link from search results). */
  highlightLine?: number;
  /** Show the copy / wrap toolbar. */
  toolbar?: boolean;
  /** Show a line-number gutter. Turn off for short snippets. */
  lineNumbers?: boolean;
  /** Replaces the built-in copy (e.g. to copy the whole file while only a window of it is shown). Throw to signal failure. */
  onCopy?: () => void | Promise<void>;
}

/** Source viewer: line numbers, syntax colours, optional wrapping, copy. */
export function CodeBlock({
  code,
  language,
  highlightLine,
  toolbar = true,
  lineNumbers = true,
  onCopy,
}: CodeBlockProps) {
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const highlighter = useHighlighter(Boolean(language) && code.length <= HIGHLIGHT_LIMIT_CHARS);

  const html = useMemo(() => {
    const lines =
      highlighter && language && code.length <= HIGHLIGHT_LIMIT_CHARS
        ? highlighter.highlightLines(code, language)
        : splitLines(code).map(escapeForHtml);
    return lines
      .map((line, index) => {
        const number = index + 1;
        const emphasis = number === highlightLine ? ' hl' : '';
        return `<span class="line${emphasis}" data-n="${number}">${line === '' ? ' ' : line}</span>`;
      })
      .join('\n');
  }, [code, language, highlighter, highlightLine]);

  useEffect(() => {
    if (!highlightLine) return;
    rootRef.current?.querySelector('.hl')?.scrollIntoView({ block: 'center' });
  }, [highlightLine, code]);

  const copy = async () => {
    try {
      if (onCopy) await onCopy();
      else await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard needs a secure context; over plain http on the LAN it may be refused.
    }
  };

  return (
    <div ref={rootRef} className={styles.root}>
      {toolbar && (
        <div className={styles.toolbar}>
          <span className={styles.lang}>{language ?? 'text'}</span>
          <IconButton
            label={wrap ? 'Stop wrapping lines' : 'Wrap long lines'}
            onClick={() => setWrap((v) => !v)}
            tone={wrap ? 'accent' : 'default'}
          >
            <WrapText size={18} />
          </IconButton>
          <IconButton label="Copy code" onClick={() => void copy()}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
          </IconButton>
        </div>
      )}
      <pre
        className={cx(styles.pre, wrap && styles.wrap, lineNumbers && styles.numbered)}
        tabIndex={0}
      >
        {/* Lines are escaped or produced by highlight.js, never raw file HTML. */}
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
