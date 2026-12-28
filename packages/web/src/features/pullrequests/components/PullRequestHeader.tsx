import { ArrowRight, GitBranch, Zap } from 'lucide-react';
import type { PullRequestDetail } from '@pocket/shared';
import { Avatar, Badge, RelativeTime } from '@/ui';
import { shortBranch } from '../model/paths';
import { mergeProblem } from '../model/status';
import { PullRequestStatusBadge } from './PullRequestStatusBadge';
import styles from './PullRequestHeader.module.css';

/** Closing line of the author row: who did what, and when. */
function Timeline({ pr }: { pr: PullRequestDetail }) {
  if (pr.status === 'completed' && pr.closedDate) {
    return (
      <>
        completed <RelativeTime value={pr.closedDate} />
        {pr.completedBy ? ` by ${pr.completedBy.displayName}` : null}
      </>
    );
  }
  if (pr.status === 'abandoned' && pr.closedDate) {
    return (
      <>
        abandoned <RelativeTime value={pr.closedDate} />
      </>
    );
  }
  return (
    <>
      opened <RelativeTime value={pr.creationDate} />
    </>
  );
}

/** Title, state, author and branches: the part of the screen that stays the same on every tab. */
export function PullRequestHeader({ pr }: { pr: PullRequestDetail }) {
  const open = pr.status === 'active';
  const problem = open ? mergeProblem(pr.mergeStatus) : undefined;
  const ProblemIcon = problem?.icon;

  return (
    <header className={styles.header}>
      <h1 className={styles.title}>{pr.title}</h1>

      <div className={styles.badges}>
        <PullRequestStatusBadge pr={pr} solid />
        {problem && ProblemIcon && (
          <Badge tone={problem.tone} icon={<ProblemIcon aria-hidden />}>
            {problem.label}
          </Badge>
        )}
        {open && pr.hasAutoComplete && (
          <Badge tone="info" icon={<Zap aria-hidden />}>
            Auto-complete on
          </Badge>
        )}
      </div>

      <p className={styles.author}>
        <Avatar person={pr.createdBy} size={24} />
        <span className={styles.authorText}>
          <strong>{pr.createdBy.displayName}</strong> <Timeline pr={pr} />
        </span>
      </p>

      <p className={styles.branches}>
        <GitBranch size={14} className={styles.branchIcon} aria-hidden />
        <code className={styles.branch}>{shortBranch(pr.sourceBranch)}</code>
        <ArrowRight size={14} className={styles.arrow} aria-hidden />
        <span className="sr-only">into</span>
        <code className={styles.branch}>{shortBranch(pr.targetBranch)}</code>
      </p>
    </header>
  );
}
