import { ArrowUp, CircleDot, LoaderCircle } from 'lucide-react';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button, EmptyState, ErrorState, ListSkeleton, LoadMore, LogView, useToast } from '@/ui';
import { ApiError } from '@/api/client';
import { useFollowTail, scrollPageToEnd } from '../hooks/useLogScroll';
import { useLogChunks } from '../hooks/useLogChunks';
import { hasEarlier, hasLater, lastLine, type LogPlan } from '../model/logWindow';
import { describeError } from '../model/run';
import styles from './LogLoader.module.css';

interface LogLoaderProps {
  runId: number;
  logId: number;
  plan: LogPlan;
  /** The step is writing right now. */
  live: boolean;
}

/**
 * Shows one step's log: opens at the right place, pages in either direction and, while the step runs, follows its
 * output. Mount it with a `key` per log; the plan is only read on the first load.
 */
export function LogLoader({ runId, logId, plan, live }: LogLoaderProps) {
  const toast = useToast();
  const log = useLogChunks({
    runId,
    logId,
    plan,
    live,
    onError: (error) => toast.error(describeError(error)),
  });
  useFollowTail(live, log.window);

  const { initial, window: lines } = log;
  const placed = useRef(false);
  useLayoutEffect(() => {
    if (placed.current || initial?.kind !== 'end') return;
    placed.current = true;
    scrollPageToEnd();
  }, [initial]);

  if (log.phase === 'loading')
    return (
      <Padded>
        <ListSkeleton rows={8} />
      </Padded>
    );
  if (log.phase === 'error' || !lines)
    return (
      <Padded>
        <LogError error={log.error} onRetry={log.retry} />
      </Padded>
    );
  if (lines.lines.length === 0 && !live) {
    return (
      <Padded>
        <EmptyState title="This log is empty" description="The step did not write any output." />
      </Padded>
    );
  }

  return (
    <div className={styles.loader}>
      {live && (
        <Padded>
          <div className={styles.live} role="status">
            <CircleDot size={14} aria-hidden /> Live · updating every few seconds
          </div>
        </Padded>
      )}
      {hasEarlier(lines) && (
        <Padded>
          <Button
            variant="secondary"
            block
            icon={
              log.busy === 'earlier' ? (
                <LoaderCircle size={18} className={styles.spin} />
              ) : (
                <ArrowUp size={18} />
              )
            }
            disabled={log.busy !== undefined}
            onClick={() => void log.loadEarlier()}
          >
            {`Load earlier lines (${(lines.first - 1).toLocaleString()} above)`}
          </Button>
        </Padded>
      )}
      <LogView
        className={styles.logView}
        lines={lines.lines}
        firstLine={lines.first}
        scrollToLine={initial?.kind === 'line' ? initial.line : undefined}
      />
      {!live && hasLater(lines) && (
        <Padded>
          <LoadMore
            hasMore
            loading={log.busy === 'later'}
            onLoad={() => void log.loadLater()}
            label={`Load more lines (${(lines.total - lastLine(lines)).toLocaleString()} left)`}
          />
        </Padded>
      )}
    </div>
  );
}

/** The log itself runs edge to edge; everything around it keeps the page margin. */
function Padded({ children }: { children: ReactNode }) {
  return <div className={styles.pad}>{children}</div>;
}

function LogError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (error instanceof ApiError && error.isNotFound) {
    return (
      <EmptyState
        title="This log is not available"
        description="Azure DevOps no longer has the log for this step. Logs can be removed by retention policies."
      />
    );
  }
  return <ErrorState error={error} onRetry={onRetry} title="Could not load the log" />;
}
