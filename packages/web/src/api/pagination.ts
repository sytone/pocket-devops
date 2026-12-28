import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import type { Page, TokenPage } from '@pocket/shared';

interface OffsetOptions<T, P extends Page<T>> {
  queryKey: QueryKey;
  fetchPage: (offset: number, signal: AbortSignal) => Promise<P>;
  enabled?: boolean;
}

/**
 * Infinite list over the server's offset pages (`Page<T>`). Pages may carry extra fields
 * (`P extends Page<T>`); the first page is exposed so callers can read them.
 */
export function useOffsetList<T, P extends Page<T> = Page<T>>({
  queryKey,
  fetchPage,
  enabled,
}: OffsetOptions<T, P>) {
  const query = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    getNextPageParam: (last) => (last.hasMore ? last.nextOffset : undefined),
  });
  const firstPage = query.data?.pages[0];
  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    total: firstPage?.total,
    firstPage,
  };
}

interface TokenOptions<T> {
  queryKey: QueryKey;
  fetchPage: (token: string | undefined, signal: AbortSignal) => Promise<TokenPage<T>>;
  enabled?: boolean;
}

/** Infinite list over continuation-token pages (`TokenPage<T>`), used by build runs. */
export function useTokenList<T>({ queryKey, fetchPage, enabled }: TokenOptions<T>) {
  const query = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    getNextPageParam: (last) => (last.hasMore ? last.continuationToken : undefined),
  });
  return { ...query, items: query.data?.pages.flatMap((page) => page.items) ?? [] };
}
