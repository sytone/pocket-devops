import { FolderGit2, GitBranch, GitFork } from 'lucide-react';
import type { RepoSummary } from '@pocket/shared';
import { Badge, ListRow } from '@/ui';
import { formatBytes } from '@/lib/format';
import { cx } from '@/lib/cx';
import { repoUrl } from '../lib/urls';
import { IconTile } from './IconTile';
import styles from './RepoRow.module.css';

/** One repository in a list. Disabled repositories cannot be browsed, so they are shown but not tappable. */
export function RepoRow({ repo }: { repo: RepoSummary }) {
  const facts = [
    repo.defaultBranch ? (
      <span key="branch" className={styles.fact}>
        <GitBranch size={13} aria-hidden />
        <span className="truncate">{repo.defaultBranch}</span>
      </span>
    ) : null,
    repo.size ? <span key="size">{formatBytes(repo.size)}</span> : null,
  ].filter(Boolean);

  const badges =
    repo.isDisabled || repo.isFork ? (
      <>
        {repo.isDisabled && <Badge tone="warning">Disabled</Badge>}
        {repo.isFork && (
          <Badge tone="neutral" icon={<GitFork size={12} aria-hidden />}>
            Fork
          </Badge>
        )}
      </>
    ) : undefined;

  return (
    <div className={cx(repo.isDisabled && styles.disabled)}>
      <ListRow
        leading={
          <IconTile tone={repo.isDisabled ? 'neutral' : 'running'}>
            <FolderGit2 size={20} />
          </IconTile>
        }
        title={repo.name}
        subtitle={facts.length ? <span className={styles.facts}>{facts}</span> : undefined}
        meta={badges}
        to={repo.isDisabled ? undefined : repoUrl(repo.name)}
      />
    </div>
  );
}
