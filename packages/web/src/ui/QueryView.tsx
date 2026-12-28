import type { ReactNode } from 'react';
import { EmptyState, ErrorState, ListSkeleton } from './States';

/** The slice of a TanStack query result that QueryView needs (works for useQuery and mutations' data too). */
interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  isPending: boolean;
  isError: boolean;
  refetch: () => unknown;
}

interface QueryViewProps<T> {
  query: QueryLike<T>;
  children: (data: T) => ReactNode;
  skeleton?: ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
}

/**
 * One place that decides between loading, error, empty and content, so every screen handles
 * all four states the same way.
 */
export function QueryView<T>({ query, children, skeleton, isEmpty, empty }: QueryViewProps<T>) {
  if (query.isPending) return <>{skeleton ?? <ListSkeleton />}</>;
  if (query.isError && query.data === undefined) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data as T;
  if (isEmpty?.(data)) return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;
  return <>{children(data)}</>;
}
