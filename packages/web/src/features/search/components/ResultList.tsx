import type { ReactNode } from 'react';
import { EmptyState, ErrorState, ListSkeleton, LoadMore } from '@/ui';
import { formatCount } from '@/lib/format';
import styles from './ResultList.module.css';

/** The slice of an infinite query result (see useOffsetList) the list needs. */
export interface InfiniteListLike<T> {
  items: T[];
  total?: number;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => unknown;
}

interface ResultListProps<T> {
  list: InfiniteListLike<T>;
  query: string;
  /** Wraps the rows (for example in a Group). Cards are spaced by the list itself. */
  render: (items: T[]) => ReactNode;
  noun: string;
  /** Shown above the results, e.g. a notice that the search index was unavailable. */
  notice?: ReactNode;
}

export function ResultNotice({ children }: { children: ReactNode }) {
  return <p className={styles.notice}>{children}</p>;
}

/** Loading, error, empty and paged content for one kind of search result. */
export function ResultList<T>({ list, query, render, noun, notice }: ResultListProps<T>) {
  if (list.isPending) return <ListSkeleton rows={5} />;
  if (list.isError && list.items.length === 0)
    return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  if (list.items.length === 0) {
    return (
      <EmptyState
        title={`No ${noun} found`}
        description={`Nothing matched “${query}”. Try fewer or different words.`}
      />
    );
  }

  return (
    <div className={styles.results} aria-live="polite">
      <p className={styles.count}>
        {list.total !== undefined ? `${formatCount(list.total)} ${noun}` : noun}
      </p>
      {notice}
      {render(list.items)}
      <LoadMore
        hasMore={list.hasNextPage}
        loading={list.isFetchingNextPage}
        error={list.isFetchNextPageError}
        onLoad={() => void list.fetchNextPage()}
      />
    </div>
  );
}
