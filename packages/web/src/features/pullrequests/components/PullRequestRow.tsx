import { Link } from 'react-router';
import { ArrowRight, Zap } from 'lucide-react';
import type { PullRequestSummary } from '@pocket/shared';
import { Avatar, Badge, RelativeTime } from '@/ui';
import { routes } from '@/lib/routes';
import { shortBranch } from '../model/paths';
import { mergeProblem } from '../model/status';
import { PullRequestStatusBadge } from './PullRequestStatusBadge';
import { ReviewSummary } from './ReviewSummary';
import styles from './PullRequestRow.module.css';

/** One pull request in a list: a single link, so it works inside a `Group`. */
export function PullRequestRow({ pr }: { pr: PullRequestSummary }) {
  const open = pr.status === 'active';
  const when = !open && pr.closedDate ? pr.closedDate : pr.creationDate;
  const problem = open ? mergeProblem(pr.mergeStatus) : undefined;
  const ProblemIcon = problem?.icon;

  return (
    <Link to={routes.pullRequest(pr.id)} className={styles.row}>
      <span className={styles.top}>
        <span className={styles.id}>!{pr.id}</span>
        <PullRequestStatusBadge pr={pr} />
        <span className={styles.time}>
          <RelativeTime value={when} />
        </span>
      </span>

      <span className={styles.title}>{pr.title}</span>

      <span className={styles.branches}>
        <span className={styles.repo}>{pr.repo.name}</span>
        <code className={styles.branch}>{shortBranch(pr.sourceBranch)}</code>
        <ArrowRight size={12} className={styles.arrow} aria-hidden />
        <span className="sr-only">into</span>
        <code className={styles.branch}>{shortBranch(pr.targetBranch)}</code>
      </span>

      <span className={styles.people}>
        <span className={styles.author}>
          <Avatar person={pr.createdBy} size={20} />
          <span className="truncate">{pr.createdBy.displayName}</span>
        </span>
        <ReviewSummary reviewers={pr.reviewers} />
      </span>

      {(problem || (open && pr.hasAutoComplete)) && (
        <span className={styles.hints}>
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
        </span>
      )}
    </Link>
  );
}
