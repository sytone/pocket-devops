import { useMemo, useState } from 'react';
import { Button, CodeBlock } from '@/ui';
import { formatCount } from '@/lib/format';
import { useCopy } from '../../hooks/useCopy';
import { initialLineLimit, nextLineLimit, takeLines } from '../../lib/windowing';
import styles from './TextViewer.module.css';

interface TextViewerProps {
  text: string;
  language?: string;
  /** 1-based line to highlight and scroll to. */
  line?: number;
}

/**
 * Source code with line numbers. Only a slice of lines is in the DOM at once, so a 20,000 line file
 * opens instantly; the rest is one tap away. Copy always copies the whole file.
 */
export function TextViewer({ text, language, line }: TextViewerProps) {
  const copy = useCopy();
  const [limit, setLimit] = useState(() => initialLineLimit(line));
  const [highlight, setHighlight] = useState(line);
  const slice = useMemo(() => takeLines(text, limit), [text, limit]);

  const showMore = (next: number) => {
    // Extending the text would otherwise scroll back to the deep-linked line.
    setHighlight(undefined);
    setLimit(next);
  };

  const onCopy = async () => {
    if (!(await copy(text, 'File copied'))) throw new Error('Copy failed');
  };

  return (
    <div className={styles.root}>
      <div className={styles.code}>
        <CodeBlock
          code={slice.text}
          language={language}
          highlightLine={highlight}
          onCopy={onCopy}
        />
      </div>
      {!slice.complete && (
        <div className={styles.more}>
          <p className={styles.progress}>
            Showing {formatCount(slice.shownLines)} of {formatCount(slice.totalLines)} lines
          </p>
          <div className={styles.buttons}>
            <Button
              variant="secondary"
              onClick={() => showMore(nextLineLimit(limit, slice.totalLines))}
            >
              Show more lines
            </Button>
            <Button variant="ghost" onClick={() => showMore(slice.totalLines)}>
              Show all
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
