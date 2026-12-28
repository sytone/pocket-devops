import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type {
  BranchOption,
  BuildArtifact,
  BuildChange,
  LinkedWorkItem,
  LogChunk,
  PipelineSummary,
  QueueRunInput,
  RunDetail,
  RunListQuery,
  RunSummary,
  RunTimeline,
  TestSummary,
  TokenPage,
} from '@pocket/shared';
import { api } from '@/api/client';
import { useTokenList } from '@/api/pagination';
import { useVisibleInterval } from './hooks/useVisibleInterval';
import { isLiveRun } from './model/run';
import { isActiveStatus } from './model/status';
import { hasActiveNode } from './model/timeline';

/** How often each kind of data refreshes while something is in progress. Queries pause while the tab is hidden. */
export const POLL_MS = {
  runList: 10_000,
  run: 5_000,
  details: 15_000,
  definitions: 30_000,
} as const;

/** One place that owns every query key, so invalidation can never miss a spelling. */
export const pipelineKeys = {
  root: ['pipelines'] as const,
  definitions: () => [...pipelineKeys.root, 'definitions'] as const,
  branches: (definitionId: number, q: string) =>
    [...pipelineKeys.root, 'branches', definitionId, q] as const,
  runLists: () => [...pipelineKeys.root, 'runs'] as const,
  runList: (query: RunListQuery) => [...pipelineKeys.runLists(), query] as const,
  run: (id: number) => [...pipelineKeys.root, 'run', id] as const,
  runDetail: (id: number) => [...pipelineKeys.run(id), 'detail'] as const,
  timeline: (id: number) => [...pipelineKeys.run(id), 'timeline'] as const,
  tests: (id: number) => [...pipelineKeys.run(id), 'tests'] as const,
  artifacts: (id: number) => [...pipelineKeys.run(id), 'artifacts'] as const,
  changes: (id: number) => [...pipelineKeys.run(id), 'changes'] as const,
  workItems: (id: number) => [...pipelineKeys.run(id), 'workitems'] as const,
};

// --- pipelines (definitions) -----------------------------------------------------------------

const hasLiveLatestRun = (pipelines: PipelineSummary[] | undefined): boolean =>
  pipelines?.some((p) => p.latestRun && isLiveRun(p.latestRun)) ?? false;

const runApi = (id: number) => `/api/runs/${id}`;

const fetchPipelines = (signal: AbortSignal) =>
  api.get<PipelineSummary[]>('/api/pipelines', undefined, signal);

/** Every pipeline, most recently active first. Searching is done on this list, so typing never hits the network. */
export function usePipelines(options: { poll?: boolean } = {}) {
  return useQuery({
    queryKey: pipelineKeys.definitions(),
    queryFn: ({ signal }) => fetchPipelines(signal),
    staleTime: 60_000,
    refetchInterval: options.poll
      ? (query) => (hasLiveLatestRun(query.state.data) ? POLL_MS.definitions : false)
      : false,
  });
}

/** There is no single-pipeline endpoint, so this selects from the shared list. */
export function usePipeline(id: number | undefined) {
  return useQuery({
    queryKey: pipelineKeys.definitions(),
    queryFn: ({ signal }) => fetchPipelines(signal),
    staleTime: 60_000,
    enabled: id !== undefined,
    select: (pipelines) => pipelines.find((p) => p.id === id),
  });
}

export function useBranches(definitionId: number | undefined, q: string, enabled = true) {
  return useQuery({
    queryKey: pipelineKeys.branches(definitionId ?? 0, q),
    queryFn: ({ signal }) =>
      api.get<BranchOption[]>(`/api/pipelines/${definitionId}/branches`, { q }, signal),
    enabled: enabled && definitionId !== undefined,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

// --- runs -------------------------------------------------------------------------------------

/** Paged run list. Refreshes itself while a recent run is queued or running. */
export function useRunList(query: RunListQuery, options: { enabled?: boolean } = {}) {
  const enabled = options.enabled ?? true;
  const list = useTokenList<RunSummary>({
    queryKey: pipelineKeys.runList(query),
    fetchPage: (token, signal) =>
      api.get<TokenPage<RunSummary>>('/api/runs', { ...query, continuationToken: token }, signal),
    enabled,
  });

  const live = list.items.some((run) => isLiveRun(run));
  const { isFetching, refetch } = list;
  useVisibleInterval(
    () => {
      if (!isFetching) void refetch({ cancelRefetch: false });
    },
    POLL_MS.runList,
    enabled && live,
  );
  return { ...list, live };
}

/** Refreshes everything that depends on a run's outcome. */
function invalidateRun(client: QueryClient, id: number): Promise<unknown> {
  return Promise.all([
    client.invalidateQueries({ queryKey: pipelineKeys.run(id) }),
    client.invalidateQueries({ queryKey: pipelineKeys.runLists() }),
    client.invalidateQueries({ queryKey: pipelineKeys.definitions() }),
  ]);
}

export function useRun(id: number) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: pipelineKeys.runDetail(id),
    queryFn: ({ signal }) => api.get<RunDetail>(runApi(id), undefined, signal),
    refetchInterval: (q) => (isActiveStatus(q.state.data?.status) ? POLL_MS.run : false),
  });

  // When a run finishes, its timeline, tests and artifacts are final: refresh them once.
  const active = isActiveStatus(query.data?.status);
  const wasActive = useRef(false);
  useEffect(() => {
    if (wasActive.current && !active) void invalidateRun(client, id);
    wasActive.current = active;
  }, [active, client, id]);

  return query;
}

/** Keeps polling while the run is active or any step is still moving (the last update after it finishes). */
export function useTimeline(id: number, runActive: boolean) {
  return useQuery({
    queryKey: pipelineKeys.timeline(id),
    queryFn: ({ signal }) => api.get<RunTimeline>(`${runApi(id)}/timeline`, undefined, signal),
    refetchInterval: (q) => (runActive || hasActiveNode(q.state.data) ? POLL_MS.run : false),
  });
}

export function useTests(id: number, runActive: boolean) {
  return useQuery({
    queryKey: pipelineKeys.tests(id),
    queryFn: ({ signal }) => api.get<TestSummary>(`${runApi(id)}/tests`, undefined, signal),
    refetchInterval: runActive ? POLL_MS.details : false,
  });
}

export function useArtifacts(id: number, runActive: boolean) {
  return useQuery({
    queryKey: pipelineKeys.artifacts(id),
    queryFn: ({ signal }) => api.get<BuildArtifact[]>(`${runApi(id)}/artifacts`, undefined, signal),
    refetchInterval: runActive ? POLL_MS.details : false,
  });
}

export function useChanges(id: number) {
  return useQuery({
    queryKey: pipelineKeys.changes(id),
    queryFn: ({ signal }) => api.get<BuildChange[]>(`${runApi(id)}/changes`, undefined, signal),
  });
}

export function useRunWorkItems(id: number) {
  return useQuery({
    queryKey: pipelineKeys.workItems(id),
    queryFn: ({ signal }) =>
      api.get<LinkedWorkItem[]>(`${runApi(id)}/workitems`, undefined, signal),
  });
}

/** One slice of a step's log. Logs are not cached by TanStack: the log hook owns its own window of lines. */
export function fetchLogChunk(
  runId: number,
  logId: number,
  range: { start: number; end?: number; limit?: number },
  signal?: AbortSignal,
): Promise<LogChunk> {
  return api.get<LogChunk>(`${runApi(runId)}/logs/${logId}`, range, signal);
}

// --- actions ----------------------------------------------------------------------------------

/** Pull-to-refresh: refetches whatever is on screen under `root`, resolving when the data is back. */
export function useRefresh(root: readonly unknown[] = pipelineKeys.root) {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: root });
}

export function useQueueRun() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: QueueRunInput) => api.post<RunDetail>('/api/runs', input),
    onSuccess: (run) => {
      client.setQueryData(pipelineKeys.runDetail(run.id), run);
      void client.invalidateQueries({ queryKey: pipelineKeys.runLists() });
      void client.invalidateQueries({ queryKey: pipelineKeys.definitions() });
    },
  });
}

export function useCancelRun(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<RunDetail>(`${runApi(id)}/cancel`),
    onSuccess: (run) => {
      client.setQueryData(pipelineKeys.runDetail(id), run);
      void invalidateRun(client, id);
    },
  });
}

/** `stage` is the stage identifier, not its display name. */
export function useRetryStage(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ stage, forceRetryAllJobs }: { stage: string; forceRetryAllJobs: boolean }) =>
      api.post<RunTimeline>(`${runApi(id)}/stages/${encodeURIComponent(stage)}/retry`, {
        forceRetryAllJobs,
      }),
    onSuccess: (timeline) => {
      client.setQueryData(pipelineKeys.timeline(id), timeline);
      void invalidateRun(client, id);
    },
  });
}
