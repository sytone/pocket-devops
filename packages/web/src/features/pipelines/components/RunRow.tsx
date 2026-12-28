import { CalendarClock, GitBranch, GitCommitHorizontal, GitPullRequest } from 'lucide-react';
import { Link } from 'react-router';
import type { RunSummary } from '@pocket/shared';
import { Avatar, RelativeTime } from '@/ui';
import { cx } from '@/lib/cx';
import {
  isLiveRun,
  isPullRequestRun,
  isScheduledRun,
  requesterLabel,
  runStartedAt,
  shortSha,
} from '../model/run';
import { statusPresentation } from '../model/status';
import { RunDuration } from './RunDuration';
import { RunStatusBadge } from './RunStatusBadge';
import styles from './RunRow.module.css';

interface RunRowProps {
  run: RunSummary;
  /** Leave the pipeline name out when the screen is already about one pipeline. */
  hidePipeline?: boolean;
}

/** One build run in a list: what ran, where, who started it, and how it went. */
export function RunRow({ run, hidePipeline }: RunRowProps) {
  const { tone } = statusPresentation(run.status);
  const live = isLiveRun(run);
  const scheduled = isScheduledRun(run);
  const pullRequest = isPullRequestRun(run);
  const sha = shortSha(run.sourceVersion);

  return (
    <Link
      to={`/pipelines/run/${run.id}`}
      className={styles.row}
      data-tone={tone}
      data-live={live || undefined}
    >
      <span className={styles.accent} aria-hidden />
      <span className={styles.body}>
        <span className={styles.top}>
          <span className={cx(styles.title, 'truncate')}>
            {hidePipeline ? `#${run.buildNumber}` : run.pipeline.name}
          </span>
          <span className={styles.when}>
            <RelativeTime value={runStartedAt(run)} />
          </span>
        </span>

        <span className={styles.line}>
          <RunStatusBadge status={run.status} short />
          {!hidePipeline && <span className={cx(styles.build, 'mono')}>#{run.buildNumber}</span>}
          {run.branch && (
            <span className={cx(styles.branch, 'mono')}>
              {pullRequest ? (
                <GitPullRequest size={13} aria-hidden />
              ) : (
                <GitBranch size={13} aria-hidden />
              )}
              <span className="truncate">{run.branch}</span>
            </span>
          )}
        </span>

        <span className={styles.meta}>
          <span className={styles.who}>
            {scheduled ? (
              <CalendarClock size={14} aria-hidden />
            ) : (
              run.requestedFor && <Avatar person={run.requestedFor} size={20} />
            )}
            <span className="truncate">{requesterLabel(run)}</span>
          </span>
          <RunDuration run={run} live={live} />
          {sha && (
            <span className={cx(styles.sha, 'mono')}>
              <GitCommitHorizontal size={14} aria-hidden />
              {sha}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
