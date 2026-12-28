import { memo, useEffect, useMemo } from 'react';
import type { DiffLine, FileDiff, PullRequestThread } from '@pocket/shared';
import { DiffView, Section } from '@/ui';
import { groupThreadsForDiff } from '../model/anchors';
import { ThreadCard } from './ThreadCard';
import styles from './DiffContent.module.css';

interface DiffContentProps {
  prId: number;
  diff: FileDiff;
  /** Every conversation of the pull request; the ones for this file are picked here. */
  threads: readonly PullRequestThread[];
  /** Thread to scroll to and highlight (arriving from the Comments tab). */
  focusThread?: number;
  onCommentLine: (line: DiffLine) => void;
}

function ThreadList({
  prId,
  threads,
  focusThread,
  showAnchor,
}: {
  prId: number;
  threads: readonly PullRequestThread[];
  focusThread?: number;
  showAnchor?: boolean;
}) {
  return (
    <div className={styles.threads}>
      {threads.map((thread) => (
        <ThreadCard
          key={thread.id}
          prId={prId}
          thread={thread}
          showAnchor={showAnchor}
          highlighted={thread.id === focusThread}
        />
      ))}
    </div>
  );
}

/** The diff of one file with its conversations: file-level ones above, line ones right under their line. */
export const DiffContent = memo(function DiffContent({
  prId,
  diff,
  threads,
  focusThread,
  onCommentLine,
}: DiffContentProps) {
  const grouped = useMemo(() => groupThreadsForDiff(threads, diff), [threads, diff]);

  useEffect(() => {
    if (focusThread === undefined) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById(`thread-${focusThread}`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [focusThread, diff.path]);

  return (
    <div className={styles.content}>
      {grouped.fileLevel.length > 0 && (
        <Section title="Comments on this file" count={grouped.fileLevel.length}>
          <ThreadList prId={prId} threads={grouped.fileLevel} focusThread={focusThread} />
        </Section>
      )}
      {grouped.orphaned.length > 0 && (
        <Section title="Comments on other versions" count={grouped.orphaned.length}>
          <p className={styles.note}>
            These were written on lines that are no longer part of this diff.
          </p>
          <ThreadList prId={prId} threads={grouped.orphaned} focusThread={focusThread} showAnchor />
        </Section>
      )}
      <DiffView
        diff={diff}
        onLineSelect={onCommentLine}
        renderAfterLine={(line) => {
          const onLine = grouped.forLine(line);
          return onLine.length > 0 ? (
            <ThreadList prId={prId} threads={onLine} focusThread={focusThread} />
          ) : null;
        }}
      />
    </div>
  );
});
