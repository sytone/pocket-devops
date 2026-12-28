import { GitPullRequest, PartyPopper } from 'lucide-react';
import { Button, EmptyState, ErrorState, Group, ListSkeleton, LoadMore } from '@/ui';
import { pluralize } from '@/lib/format';
import { usePullRequestList } from '../api';
import {
  emptyCopy,
  hasNarrowingFilters,
  isReviewQueue,
  toListQuery,
  type ListFilters,
} from '../model/filters';
import { PullRequestRow } from './PullRequestRow';
import styles from './PullRequestList.module.css';

interface PullRequestListProps {
  filters: ListFilters;
  onClear: () => void;
}

/** The infinite list for the current filters, with its loading, error and empty states. */
export function PullRequestList({ filters, onClear }: PullRequestListProps) {
  const query = usePullRequestList(toListQuery(filters));

  if (query.isPending) return <ListSkeleton rows={5} />;
  if (query.isError && query.items.length === 0)
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  if (query.items.length === 0) {
    const copy = emptyCopy(filters);
    const caughtUp = isReviewQueue(filters);
    return (
      <EmptyState
        title={copy.title}
        description={copy.description}
        icon={caughtUp ? <PartyPopper size={26} /> : <GitPullRequest size={26} />}
        action={
          hasNarrowingFilters(filters) && !caughtUp ? (
            <Button variant="secondary" size="sm" onClick={onClear}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
    );
  }

  const count = `${pluralize(query.items.length, 'pull request')}${query.hasNextPage ? '+' : ''}`;
  return (
    <div className={styles.list}>
      <p className={styles.caption} aria-live="polite">
        {count}
      </p>
      <Group>
        {query.items.map((pr) => (
          <PullRequestRow key={pr.id} pr={pr} />
        ))}
      </Group>
      <LoadMore
        hasMore={Boolean(query.hasNextPage)}
        loading={query.isFetchingNextPage}
        error={query.isFetchNextPageError}
        onLoad={() => void query.fetchNextPage()}
      />
    </div>
  );
}
