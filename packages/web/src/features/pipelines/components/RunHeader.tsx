import { Ban, GitBranch, GitCommitHorizontal, GitPullRequest, RotateCcw } from 'lucide-react';
import type { RunDetail } from '@pocket/shared';
import { Avatar, Badge, Button, Field, FieldGrid, Group, ListRow } from '@/ui';
import { formatDateTime } from '@/lib/format';
import { cx } from '@/lib/cx';
import {
  isLiveRun,
  reasonLabel,
  firstLine,
  isScheduledRun,
  requesterLabel,
  shortSha,
  validationNotices,
} from '../model/run';
import { pullRequestPath } from '../model/links';
import { Notice } from './Notice';
import { RunDuration } from './RunDuration';
import { RunStatusBadge } from './RunStatusBadge';
import styles from './RunHeader.module.css';

const MAX_TAGS = 5;

interface RunHeaderProps {
  run: RunDetail;
  onCancel: () => void;
  onRerun: () => void;
}

/** Everything about a run that fits above the tabs: state, source, people, times and the main actions. */
export function RunHeader({ run, onCancel, onRerun }: RunHeaderProps) {
  const sha = shortSha(run.sourceVersion);
  const message = firstLine(run.triggerMessage ?? run.sourceVersionMessage);
  const notices = validationNotices(run.validationResults);
  const tags = run.tags.slice(0, MAX_TAGS);

  return (
    <section className={styles.header} aria-label="Run summary">
      <div className={styles.status}>
        <RunStatusBadge status={run.status} solid />
        <RunDuration run={run} live={isLiveRun(run)} />
      </div>

      <div className={styles.source}>
        {run.branch && (
          <span className={cx(styles.chip, 'mono')}>
            <GitBranch size={14} aria-hidden />
            <span className="truncate">{run.branch}</span>
          </span>
        )}
        {sha && (
          <span className={cx(styles.chip, 'mono')}>
            <GitCommitHorizontal size={14} aria-hidden />
            {sha}
          </span>
        )}
      </div>
      {message && <p className={styles.message}>{message}</p>}

      {notices.map((notice) => (
        <Notice key={notice.message} tone={notice.tone}>
          {notice.message}
        </Notice>
      ))}

      <Group>
        <FieldGrid>
          <Field label="Requested by">
            <span className={styles.person}>
              {!isScheduledRun(run) && run.requestedFor && (
                <Avatar person={run.requestedFor} size={20} />
              )}
              <span className="truncate">{requesterLabel(run)}</span>
            </span>
          </Field>
          <Field label="Reason">{reasonLabel(run.reason)}</Field>
          {run.queueTime && <Field label="Queued">{formatDateTime(run.queueTime)}</Field>}
          {run.startTime && <Field label="Started">{formatDateTime(run.startTime)}</Field>}
          {run.finishTime && <Field label="Finished">{formatDateTime(run.finishTime)}</Field>}
          {run.poolName && <Field label="Agent pool">{run.poolName}</Field>}
          {run.repo && <Field label="Repository">{run.repo.name}</Field>}
        </FieldGrid>
      </Group>

      {run.pullRequestId !== undefined && (
        <Group>
          <ListRow
            to={pullRequestPath(run.pullRequestId)}
            leading={<GitPullRequest size={20} aria-hidden />}
            title={`Pull request ${run.pullRequestId}`}
            subtitle="Triggered by this pull request"
          />
        </Group>
      )}

      {tags.length > 0 && (
        <div className={styles.tags} aria-label="Tags">
          {tags.map((tag) => (
            <Badge key={tag} tone="neutral" className={styles.tag}>
              {tag}
            </Badge>
          ))}
          {run.tags.length > MAX_TAGS && (
            <Badge tone="neutral">+{run.tags.length - MAX_TAGS} more</Badge>
          )}
        </div>
      )}

      <div className={styles.actions}>
        {run.canCancel && (
          <Button variant="danger" icon={<Ban size={18} />} onClick={onCancel}>
            Cancel run
          </Button>
        )}
        <Button variant="secondary" icon={<RotateCcw size={18} />} onClick={onRerun}>
          Run again
        </Button>
      </div>
    </section>
  );
}
