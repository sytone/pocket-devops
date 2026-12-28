import type {
  CodeSearchResult,
  Page,
  CodeSearchHit,
  WorkItemSearchHit,
  WorkItemSearchResult,
} from '@pocket/shared';
import { api } from '@/api/client';
import { useOffsetList } from '@/api/pagination';
import { isSearchable } from './query';

const PAGE_SIZE = 25;

const toPage = <T, R extends { total: number; hasMore: boolean; nextOffset?: number }>(
  items: T[],
  result: R,
): Page<T> => ({
  items,
  total: result.total,
  hasMore: result.hasMore,
  nextOffset: result.nextOffset,
});

export function useCodeSearch(query: string, enabled: boolean) {
  const q = query.trim();
  return useOffsetList<CodeSearchHit>({
    queryKey: ['search', 'code', q],
    enabled: enabled && isSearchable(q),
    fetchPage: async (offset, signal) => {
      const result = await api.get<CodeSearchResult>(
        '/api/search/code',
        { q, offset, limit: PAGE_SIZE },
        signal,
      );
      return toPage(result.hits, result);
    },
  });
}

export function useWorkItemSearch(query: string, enabled: boolean) {
  const q = query.trim();
  return useOffsetList<WorkItemSearchHit, Page<WorkItemSearchHit> & { usedFallback: boolean }>({
    queryKey: ['search', 'workitems', q],
    enabled: enabled && isSearchable(q),
    fetchPage: async (offset, signal) => {
      const result = await api.get<WorkItemSearchResult>(
        '/api/search/workitems',
        { q, offset, limit: PAGE_SIZE },
        signal,
      );
      return { ...toPage(result.hits, result), usedFallback: result.usedFallback };
    },
  });
}
