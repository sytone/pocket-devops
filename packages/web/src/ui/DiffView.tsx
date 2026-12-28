import { WrapText } from 'lucide-react';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { languageForPath, type DiffLine, type FileDiff } from '@pocket/shared';
import { cx } from '@/lib/cx';
import { escapeForHtml } from '@/lib/lines';
import { useHighlighter } from '@/lib/use-highlighter';
import { IconButton } from './Button';
import { EmptyState } from './States';
import styles from './DiffView.module.css';

/** Lines rendered before asking the user to expand; keeps huge diffs from freezing a phone. */
const RENDER_LIMIT = 1500;

interface DiffViewProps {
  diff: FileDiff;
  /** Content rendered directly below a line, e.g. the PR comment threads anchored there. */
  renderAfterLine?: (line: DiffLine) => ReactNode;
  /** Makes added/context lines tappable (start a comment). */
  onLineSelect?: (line: DiffLine) => void;
}

/** Unified diff with old/new gutters, tinted additions and deletions, and optional per-line extras. */
export function DiffView({ diff, renderAfterLine, onLineSelect }: DiffViewProps) {
  const [wrap, setWrap] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const language = languageForPath(diff.path);
  const highlighter = useHighlighter(Boolean(language));

  const total = useMemo(
    () => diff.hunks.reduce((sum, hunk) => sum + hunk.lines.length, 0),
    [diff.hunks],
  );
  const limit = expanded ? Number.POSITIVE_INFINITY : RENDER_LIMIT;

  if (diff.isBinary)
    return (
      <EmptyState title="Binary file" description="There is no text diff to show for this file." />
    );
  if (diff.tooLarge)
    return (
      <EmptyState
        title="Diff too large"
        description="This change is too big to display on a phone. Open it in the Azure DevOps website instead."
      />
    );
  if (diff.hunks.length === 0)
    return (
      <EmptyState
        title="No line changes"
        description="The file was renamed or only its mode changed."
      />
    );

  const render = (line: DiffLine): string =>
    highlighter && language
      ? (highlighter.highlightLines(line.text, language)[0] ?? '')
      : escapeForHtml(line.text);

  let shown = 0;
  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        <span className={styles.stat}>
          <span className={styles.add}>+{diff.additions}</span>
          <span className={styles.del}>−{diff.deletions}</span>
        </span>
        <IconButton
          label={wrap ? 'Stop wrapping lines' : 'Wrap long lines'}
          tone={wrap ? 'accent' : 'default'}
          onClick={() => setWrap((v) => !v)}
        >
          <WrapText size={18} />
        </IconButton>
      </div>
      <div className={cx(styles.scroller, wrap && styles.wrap)}>
        <div className={styles.table}>
          {diff.hunks.map((hunk, hunkIndex) => {
            if (shown >= limit) return null;
            return (
              <Fragment key={hunkIndex}>
                <div className={styles.hunk}>
                  @@ −{hunk.oldStart},{hunk.oldLines} +{hunk.newStart},{hunk.newLines} @@
                </div>
                {hunk.lines.map((line, lineIndex) => {
                  if (shown >= limit) return null;
                  shown++;
                  const tappable = onLineSelect && line.type !== 'del';
                  const extra = renderAfterLine?.(line);
                  return (
                    <Fragment key={lineIndex}>
                      <div
                        className={cx(styles.line, styles[line.type], tappable && styles.tappable)}
                        onClick={tappable ? () => onLineSelect(line) : undefined}
                      >
                        <span className={styles.num}>{line.oldNumber ?? ''}</span>
                        <span className={styles.num}>{line.newNumber ?? ''}</span>
                        <span className={styles.sign} aria-hidden>
                          {line.type === 'add' ? '+' : line.type === 'del' ? '−' : ' '}
                        </span>
                        <span
                          className={styles.code}
                          dangerouslySetInnerHTML={{ __html: render(line) || ' ' }}
                        />
                      </div>
                      {extra && <div className={styles.after}>{extra}</div>}
                    </Fragment>
                  );
                })}
              </Fragment>
            );
          })}
        </div>
      </div>
      {!expanded && total > RENDER_LIMIT && (
        <button type="button" className={styles.more} onClick={() => setExpanded(true)}>
          Show the remaining {total - RENDER_LIMIT} lines
        </button>
      )}
    </div>
  );
}
