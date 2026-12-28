import { useCallback } from 'react';
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import type {
  BacklogLevel,
  ClassificationNode,
  IdentityRef,
  Page,
  ProjectDetail,
  QueryTreeNode,
  TeamIteration,
  WorkItemComment,
  WorkItemDetail,
  WorkItemListQuery,
  WorkItemQueryResult,
  WorkItemSummary,
  WorkItemTypeInfo,
  WorkItemUpdate,
} from '@pocket/shared';
import { api } from '@/api/client';
import { useOffsetList } from '@/api/pagination';

const PAGE_SIZE = 30;
const META_STALE = 10 * 60_000;

/** The one place that names query keys; everything that invalidates goes through `isCollectionKey`. */
export const wiKeys = {
  all: ['workitems'] as const,
  list: (query: WorkItemListQuery) => ['workitems', 'list', query] as const,
  detail: (id: number) => ['workitems', 'detail', id] as const,
  comments: (id: number) => ['workitems', 'comments', id] as const,
  history: (id: number) => ['workitems', 'history', id] as const,
  types: ['workitems', 'meta', 'types'] as const,
  areas: ['workitems', 'meta', 'areas'] as const,
  iterations: ['workitems', 'meta', 'iterations'] as const,
  tags: (q: string) => ['workitems', 'meta', 'tags', q] as const,
  /** Prefix of every tag suggestion query, for invalidation after a tag edit. */
  allTags: ['workitems', 'meta', 'tags'] as const,
  project: ['workitems', 'project'] as const,
  members: (teamId: string) => ['workitems', 'team', teamId, 'members'] as const,
  teamIterations: (teamId: string) => ['workitems', 'team', teamId, 'iterations'] as const,
  sprint: (teamId: string, iterationId: string) =>
    ['workitems', 'sprint', teamId, iterationId] as const,
  backlogLevels: (teamId: string) => ['workitems', 'team', teamId, 'backlogs'] as const,
  backlog: (teamId: string, levelId: string) => ['workitems', 'backlog', teamId, levelId] as const,
  queryTree: (parent: string) => ['workitems', 'queryTree', parent] as const,
  queryRun: (id: string) => ['workitems', 'queryRun', id] as const,
};

const COLLECTION_KINDS = new Set(['list', 'sprint', 'backlog', 'queryRun']);

/** Lists of work items (rows show state, assignee, title...), which go stale whenever an item changes. */
export const isCollectionKey = (key: QueryKey): boolean =>
  key[0] === 'workitems' && COLLECTION_KINDS.has(String(key[1]));

/** Pull-to-refresh for the Work screen: refetches the lists and query folders that are on screen. */
export function useRefreshLists(): () => Promise<void> {
  const client = useQueryClient();
  return useCallback(
    () =>
      client.invalidateQueries({
        predicate: ({ queryKey }) =>
          isCollectionKey(queryKey) || (queryKey[0] === 'workitems' && queryKey[1] === 'queryTree'),
      }),
    [client],
  );
}

/** Pull-to-refresh for the work item screen: refetches the item and its comments and history. */
export function useRefreshItem(id: number): () => Promise<void> {
  const client = useQueryClient();
  return useCallback(
    () =>
      client.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[0] === 'workitems' &&
          ['detail', 'comments', 'history'].includes(String(queryKey[1])) &&
          queryKey[2] === id,
      }),
    [client, id],
  );
}

// --- lists ----------------------------------------------------------------------------------

/** Infinite list of work items for a server query. Also used by other features (search, PRs). */
export function useWorkItemList(query: WorkItemListQuery, options: { enabled?: boolean } = {}) {
  return useOffsetList<WorkItemSummary>({
    queryKey: wiKeys.list(query),
    enabled: options.enabled,
    fetchPage: (offset, signal) =>
      api.get<Page<WorkItemSummary>>(
        '/api/workitems',
        { ...query, limit: query.limit ?? PAGE_SIZE, offset },
        signal,
      ),
  });
}

// --- one work item --------------------------------------------------------------------------

export function useWorkItem(id: number) {
  return useQuery({
    queryKey: wiKeys.detail(id),
    queryFn: ({ signal }) => api.get<WorkItemDetail>(`/api/workitems/${id}`, undefined, signal),
    enabled: Number.isInteger(id) && id > 0,
  });
}

export function useComments(id: number, enabled = true) {
  return useQuery({
    queryKey: wiKeys.comments(id),
    queryFn: ({ signal }) =>
      api.get<WorkItemComment[]>(`/api/workitems/${id}/comments`, undefined, signal),
    enabled,
  });
}

export function useHistory(id: number, enabled = true) {
  return useQuery({
    queryKey: wiKeys.history(id),
    queryFn: ({ signal }) =>
      api.get<WorkItemUpdate[]>(`/api/workitems/${id}/history`, undefined, signal),
    enabled,
  });
}

// --- project metadata -----------------------------------------------------------------------

export function useWorkItemTypes() {
  return useQuery({
    queryKey: wiKeys.types,
    queryFn: ({ signal }) =>
      api.get<WorkItemTypeInfo[]>('/api/workitems/meta/types', undefined, signal),
    staleTime: META_STALE,
  });
}

export function useAreaTree(enabled = true) {
  return useQuery({
    queryKey: wiKeys.areas,
    queryFn: ({ signal }) =>
      api.get<ClassificationNode>('/api/workitems/meta/areas', undefined, signal),
    staleTime: META_STALE,
    enabled,
  });
}

export function useIterationTree(enabled = true) {
  return useQuery({
    queryKey: wiKeys.iterations,
    queryFn: ({ signal }) =>
      api.get<ClassificationNode>('/api/workitems/meta/iterations', undefined, signal),
    staleTime: META_STALE,
    enabled,
  });
}

export function useTagSuggestions(q: string, enabled = true) {
  return useQuery({
    queryKey: wiKeys.tags(q),
    queryFn: ({ signal }) =>
      api.get<string[]>('/api/workitems/meta/tags', { q, limit: 30 }, signal),
    staleTime: 60_000,
    enabled,
    placeholderData: (previous) => previous,
  });
}

/** The project's default team, used when no team has been chosen yet. */
export function useDefaultTeamId() {
  return useQuery({
    queryKey: wiKeys.project,
    queryFn: async ({ signal }) =>
      (await api.get<ProjectDetail>('/api/project', undefined, signal)).defaultTeam?.id ?? null,
    staleTime: META_STALE,
  });
}

// --- teams, sprints, backlogs ---------------------------------------------------------------

export function useTeamMembers(teamId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: wiKeys.members(teamId ?? ''),
    queryFn: ({ signal }) =>
      api.get<IdentityRef[]>(`/api/teams/${teamId}/members`, undefined, signal),
    enabled: enabled && Boolean(teamId),
    staleTime: META_STALE,
  });
}

export function useTeamIterations(teamId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: wiKeys.teamIterations(teamId ?? ''),
    queryFn: ({ signal }) =>
      api.get<TeamIteration[]>(`/api/teams/${teamId}/iterations`, undefined, signal),
    enabled: enabled && Boolean(teamId),
    staleTime: 5 * 60_000,
  });
}

export function useIterationItems(teamId: string | undefined, iterationId: string | undefined) {
  return useQuery({
    queryKey: wiKeys.sprint(teamId ?? '', iterationId ?? ''),
    queryFn: ({ signal }) =>
      api.get<Page<WorkItemSummary>>(
        `/api/teams/${teamId}/iterations/${iterationId}/items`,
        undefined,
        signal,
      ),
    enabled: Boolean(teamId && iterationId),
  });
}

export function useBacklogLevels(teamId: string | undefined) {
  return useQuery({
    queryKey: wiKeys.backlogLevels(teamId ?? ''),
    queryFn: ({ signal }) =>
      api.get<BacklogLevel[]>(`/api/teams/${teamId}/backlogs`, undefined, signal),
    enabled: Boolean(teamId),
    staleTime: 5 * 60_000,
  });
}

export function useBacklogItems(teamId: string | undefined, levelId: string | undefined) {
  return useQuery({
    queryKey: wiKeys.backlog(teamId ?? '', levelId ?? ''),
    queryFn: ({ signal }) =>
      api.get<Page<WorkItemSummary>>(
        `/api/teams/${teamId}/backlogs/${levelId}/items`,
        undefined,
        signal,
      ),
    enabled: Boolean(teamId && levelId),
  });
}

// --- saved queries --------------------------------------------------------------------------

/** Top-level query folders (parent '') or the children of one folder. */
export function useQueryNodes(parent: string, enabled = true) {
  return useQuery({
    queryKey: wiKeys.queryTree(parent),
    queryFn: ({ signal }) =>
      api.get<QueryTreeNode[]>('/api/queries', { parent: parent || undefined }, signal),
    staleTime: 60_000,
    enabled,
  });
}

export interface QueryRunPage extends Page<WorkItemSummary> {
  queryName?: string;
  queryType?: WorkItemQueryResult['queryType'];
}

/** Rows of a saved query, paged; the first page also carries the query's name and kind. */
export function useQueryRun(id: string | undefined) {
  return useOffsetList<WorkItemSummary, QueryRunPage>({
    queryKey: wiKeys.queryRun(id ?? ''),
    enabled: Boolean(id),
    fetchPage: async (offset, signal) => {
      const result = await api.get<WorkItemQueryResult>(
        `/api/queries/${encodeURIComponent(id ?? '')}/run`,
        { offset, limit: PAGE_SIZE },
        signal,
      );
      return { ...result.page, queryName: result.queryName, queryType: result.queryType };
    },
  });
}
