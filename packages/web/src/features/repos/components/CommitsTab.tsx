import { Folder, X } from 'lucide-react';
import { useCallback } from 'react';
import { EmptyState, ErrorState, Group, ListSkeleton, LoadMore } from '@/ui';
import { useCommits } from '../api';
import { isRoot } from '../lib/paths';
import type { RefSelection } from '../lib/version';
import { CommitRow } from './CommitRow';
import styles from './CommitsTab.module.css';

interface CommitsTabProps {
  repo: string;
  gitRef?: RefSelection;
  /** History filter; the repository root means "everything". */
  path: string;
  onClearPath: () => void;
}

/** Commit history of the ref, optionally narrowed to one file or folder. */
export function CommitsTab({ repo, gitRef, path, onClearPath }: CommitsTabProps) {
  const filtered = !isRoot(path);
  const commits = useCommits({ repo, ref: gitRef, path: filtered ? path : undefined });
  const { fetchNextPage } = commits;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  return (
    <div className={styles.root}>
      {filtered && <ScopeBar path={path} onClear={onClearPath} />}
      {commits.isPending ? (
        <ListSkeleton rows={8} />
      ) : commits.isError && commits.items.length === 0 ? (
        <ErrorState error={commits.error} onRetry={() => void commits.refetch()} />
      ) : commits.items.length === 0 ? (
        <EmptyState
          title="No commits"
          description={
            filtered
              ? 'Nothing in this history touches that path on this branch.'
              : 'This branch has no commits yet.'
          }
        />
      ) : (
        <>
          <Group>
            {commits.items.map((commit) => (
              <CommitRow key={commit.id} repo={repo} commit={commit} />
            ))}
          </Group>
          {commits.isFetchNextPageError && (
            <ErrorState error={commits.error} onRetry={loadMore} title="Could not load more" />
          )}
          <LoadMore
            hasMore={commits.hasNextPage && !commits.isFetchNextPageError}
            loading={commits.isFetchingNextPage}
            onLoad={loadMore}
          />
        </>
      )}
    </div>
  );
}

function ScopeBar({ path, onClear }: { path: string; onClear: () => void }) {
  return (
    <div className={styles.scope}>
      <Folder size={16} aria-hidden className={styles.scopeIcon} />
      <span className={styles.scopeText}>
        <span className={styles.scopeLabel}>History of</span>
        <span className={styles.scopePath}>{path}</span>
      </span>
      <button type="button" className={styles.clear} onClick={onClear}>
        <X size={14} aria-hidden />
        Show all
      </button>
    </div>
  );
}
