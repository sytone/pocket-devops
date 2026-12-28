import type { ReactNode } from 'react';
import type { RunListQuery } from '@pocket/shared';
import { Dot, EmptyState, ErrorState, Group, ListSkeleton, LoadMore } from '@/ui';
import { useRunList } from '../api';
import { RunRow } from './RunRow';
import styles from './RunList.module.css';

interface RunListProps {
  query: RunListQuery;
  /** Shown when nothing matches, e.g. an offer to clear filters. */
  empty?: ReactNode;
  hidePipeline?: boolean;
}

/** Infinite list of runs that refreshes itself while any visible run is in progress. */
export function RunList({ query, empty, hidePipeline }: RunListProps) {
  const list = useRunList(query);
  const {
    items,
    isPending,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    live,
  } = list;

  if (isPending) return <ListSkeleton rows={7} />;
  if (isError && items.length === 0)
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (items.length === 0)
    return (
      <>{empty ?? <EmptyState title="No runs found" description="Nothing has run here yet." />}</>
    );

  return (
    <div className={styles.root}>
      {live && (
        <p className={styles.live} role="status">
          <Dot tone="running" pulse />
          Updating automatically
        </p>
      )}
      <Group>
        {items.map((run) => (
          <RunRow key={run.id} run={run} hidePipeline={hidePipeline} />
        ))}
      </Group>
      <LoadMore
        hasMore={Boolean(hasNextPage)}
        loading={isFetchingNextPage}
        error={isFetchNextPageError}
        onLoad={() => void fetchNextPage()}
      />
    </div>
  );
}
