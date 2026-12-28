import { ArrowDown, ArrowUp, GitBranch, GitCompareArrows, Lock } from 'lucide-react';
import { Link } from 'react-router';
import type { RefInfo } from '@pocket/shared';
import { Badge, RelativeTime, Skeleton } from '@/ui';
import { useBranchActivity, type BranchActivity } from '../api';
import { useInView } from '../hooks/useInView';
import { compareUrl, repoUrl } from '../lib/urls';
import { IconTile } from './IconTile';
import styles from './BranchRow.module.css';

interface BranchRowProps {
  repo: string;
  branch: RefInfo;
  defaultBranch: string;
}

/** A branch: tap the row to browse it, tap the compare button to see how it differs from the default branch. */
export function BranchRow({ repo, branch, defaultBranch }: BranchRowProps) {
  const isDefault = branch.isDefault || branch.name === defaultBranch;
  const [rowRef, seen] = useInView<HTMLDivElement>();
  const activity = useBranchActivity({ repo, branch: branch.name, isDefault, enabled: seen });
  const locked = branch.isLocked || activity.data?.isLocked;

  return (
    <div className={styles.row} ref={rowRef}>
      <Link
        className={styles.main}
        to={repoUrl(repo, { ref: { kind: 'branch', name: branch.name } })}
      >
        <IconTile tone={isDefault ? 'info' : 'neutral'}>
          <GitBranch size={19} />
        </IconTile>
        <span className={styles.body}>
          <span className={styles.nameLine}>
            <span className={styles.name}>{branch.name}</span>
            {isDefault && <Badge tone="info">Default</Badge>}
            {locked && (
              <Badge tone="warning" icon={<Lock size={11} aria-hidden />}>
                Locked
              </Badge>
            )}
          </span>
          <Activity
            isDefault={isDefault}
            defaultBranch={defaultBranch}
            data={activity.data}
            loading={!activity.isError && !activity.data}
          />
        </span>
      </Link>
      {!isDefault && (
        <Link
          className={styles.compare}
          to={compareUrl(repo, defaultBranch, branch.name)}
          aria-label={`Compare ${branch.name} with ${defaultBranch}`}
          title={`Compare with ${defaultBranch}`}
        >
          <GitCompareArrows size={20} aria-hidden />
        </Link>
      )}
    </div>
  );
}

interface ActivityProps {
  isDefault: boolean;
  defaultBranch: string;
  data: BranchActivity | undefined;
  loading: boolean;
}

function Activity({ isDefault, defaultBranch, data, loading }: ActivityProps) {
  if (loading) {
    return (
      <span className={styles.skeleton} aria-hidden>
        <Skeleton width="78%" height={13} />
        <Skeleton width="48%" height={11} />
      </span>
    );
  }
  if (!data) return <span className={styles.message}>Details unavailable right now.</span>;

  const hasDivergence = data.aheadCount !== undefined || data.behindCount !== undefined;
  const ahead = data.aheadCount ?? 0;
  const behind = data.behindCount ?? 0;

  return (
    <>
      {data.lastCommitMessage && <span className={styles.message}>{data.lastCommitMessage}</span>}
      <span className={styles.meta}>
        {!isDefault && hasDivergence && (
          <span className={styles.divergence} title={`Compared with ${defaultBranch}`}>
            {ahead === 0 && behind === 0 ? (
              <span>Up to date</span>
            ) : (
              <>
                <span className={styles.count}>
                  <ArrowUp size={12} aria-hidden />
                  {ahead} ahead
                </span>
                <span className={styles.count}>
                  <ArrowDown size={12} aria-hidden />
                  {behind} behind
                </span>
              </>
            )}
          </span>
        )}
        {data.lastCommitAuthor && <span className="truncate">{data.lastCommitAuthor}</span>}
        <RelativeTime value={data.lastCommitDate} />
      </span>
    </>
  );
}
