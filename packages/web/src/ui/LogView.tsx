import { ArrowDownToLine, ArrowUpToLine, Clock, TriangleAlert, WrapText } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cx } from '@/lib/cx';
import { isProblem, parseLogLines } from '@/lib/logs';
import { IconButton } from './Button';
import { EmptyState } from './States';
import styles from './LogView.module.css';

interface LogViewProps {
  lines: readonly string[];
  /** Line number of `lines[0]` within the whole log (for chunked loading). */
  firstLine?: number;
  /** Centres this line number in the viewport once, each time the value changes. */
  scrollToLine?: number;
  className?: string;
}

/** Pipeline log: errors and warnings stand out, timestamps and wrapping are toggles. */
export function LogView({ lines, firstLine = 1, scrollToLine, className }: LogViewProps) {
  const [showTime, setShowTime] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [problemsOnly, setProblemsOnly] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollToLine === undefined) return;
    rootRef.current
      ?.querySelector(`[data-line="${scrollToLine}"]`)
      ?.scrollIntoView?.({ block: 'center' });
  }, [scrollToLine]);

  const parsed = useMemo(() => parseLogLines(lines, firstLine), [lines, firstLine]);
  const problems = useMemo(() => parsed.filter(isProblem), [parsed]);
  const visible = problemsOnly ? problems : parsed;

  return (
    <div ref={rootRef} className={cx(styles.root, className)}>
      <div className={styles.toolbar}>
        <span className={styles.count}>
          {problems.length > 0
            ? `${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}`
            : `${parsed.length} lines`}
        </span>
        <IconButton
          label={problemsOnly ? 'Show all lines' : 'Show errors and warnings only'}
          tone={problemsOnly ? 'accent' : 'default'}
          onClick={() => setProblemsOnly((v) => !v)}
          disabled={problems.length === 0}
        >
          <TriangleAlert size={18} />
        </IconButton>
        <IconButton
          label={showTime ? 'Hide timestamps' : 'Show timestamps'}
          tone={showTime ? 'accent' : 'default'}
          onClick={() => setShowTime((v) => !v)}
        >
          <Clock size={18} />
        </IconButton>
        <IconButton
          label={wrap ? 'Stop wrapping lines' : 'Wrap long lines'}
          tone={wrap ? 'accent' : 'default'}
          onClick={() => setWrap((v) => !v)}
        >
          <WrapText size={18} />
        </IconButton>
        <IconButton
          label="Jump to start"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUpToLine size={18} />
        </IconButton>
        <IconButton
          label="Jump to end"
          onClick={() =>
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })
          }
        >
          <ArrowDownToLine size={18} />
        </IconButton>
      </div>
      {visible.length === 0 ? (
        <EmptyState
          title="This log is empty"
          description="The step has not written any output yet."
        />
      ) : (
        <div className={cx(styles.scroller, wrap && styles.wrap)}>
          <div className={styles.lines}>
            {visible.map((line) => (
              <div
                key={line.number}
                data-line={line.number}
                className={cx(styles.line, styles[line.kind])}
              >
                <span className={styles.num}>{line.number}</span>
                {showTime && <span className={styles.time}>{line.time ?? ''}</span>}
                <span className={styles.text}>{line.text || ' '}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
