import { RUN_RESULT_FILTERS, RUN_STATUS_FILTERS, type RunListQuery } from '@pocket/shared';

export type StatusFilter = (typeof RUN_STATUS_FILTERS)[number];
export type ResultFilter = (typeof RUN_RESULT_FILTERS)[number];
export type ReasonFilter = NonNullable<RunListQuery['reason']>;

export interface RunFilters {
  status: StatusFilter;
  /** Only meaningful while status is "completed". */
  result?: ResultFilter;
  mine: boolean;
  pipeline?: number;
  branch?: string;
  reason?: ReasonFilter;
}

export const DEFAULT_FILTERS: RunFilters = { status: 'all', mine: false };

export const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'inProgress', label: 'Running' },
  { value: 'completed', label: 'Completed' },
  { value: 'notStarted', label: 'Queued' },
];

export const RESULT_OPTIONS: { value: ResultFilter; label: string }[] = [
  { value: 'succeeded', label: 'Succeeded' },
  { value: 'partiallySucceeded', label: 'Partial' },
  { value: 'failed', label: 'Failed' },
  { value: 'canceled', label: 'Canceled' },
];

export const REASON_OPTIONS: { value: ReasonFilter; label: string }[] = [
  { value: 'ci', label: 'CI' },
  { value: 'manual', label: 'Manual' },
  { value: 'pullRequest', label: 'PR' },
  { value: 'schedule', label: 'Scheduled' },
];

const oneOf = <T extends string>(options: readonly T[], value: string | null): T | undefined =>
  options.find((option) => option === value);

/** Reads the filters out of the URL, ignoring anything that is not a known value. */
export function filtersFromParams(params: URLSearchParams): RunFilters {
  const status = oneOf(RUN_STATUS_FILTERS, params.get('status')) ?? 'all';
  const pipeline = Number(params.get('pipeline'));
  return {
    status,
    result: status === 'completed' ? oneOf(RUN_RESULT_FILTERS, params.get('result')) : undefined,
    mine: params.get('mine') === '1',
    pipeline: Number.isInteger(pipeline) && pipeline > 0 ? pipeline : undefined,
    branch: params.get('branch') || undefined,
    reason: oneOf(
      REASON_OPTIONS.map((o) => o.value),
      params.get('reason'),
    ),
  };
}

const KEYS = ['status', 'result', 'mine', 'pipeline', 'branch', 'reason'] as const;

/** Writes filters back to the URL, omitting defaults so links stay short. Other params are kept. */
export function filtersToParams(current: URLSearchParams, filters: RunFilters): URLSearchParams {
  const next = new URLSearchParams(current);
  KEYS.forEach((key) => next.delete(key));
  if (filters.status !== 'all') next.set('status', filters.status);
  if (filters.status === 'completed' && filters.result) next.set('result', filters.result);
  if (filters.mine) next.set('mine', '1');
  if (filters.pipeline !== undefined) next.set('pipeline', String(filters.pipeline));
  if (filters.branch) next.set('branch', filters.branch);
  if (filters.reason) next.set('reason', filters.reason);
  return next;
}

/** Applies a change and keeps dependent filters coherent: a branch belongs to a pipeline, a result to "completed". */
export function patchFilters(filters: RunFilters, patch: Partial<RunFilters>): RunFilters {
  const next = { ...filters, ...patch };
  if ('pipeline' in patch && patch.pipeline !== filters.pipeline && !('branch' in patch))
    next.branch = undefined;
  if (next.status !== 'completed') next.result = undefined;
  return next;
}

/** The API query for a set of filters. `locked` is a pipeline fixed by the screen (the definition page). */
export function toRunQuery(filters: RunFilters, locked?: number): RunListQuery {
  const definitionId = locked ?? filters.pipeline;
  return {
    status: filters.status,
    ...(filters.result ? { result: filters.result } : {}),
    ...(filters.mine ? { requestedBy: 'me' as const } : {}),
    ...(definitionId !== undefined ? { definitionId } : {}),
    ...(definitionId !== undefined && filters.branch ? { branch: filters.branch } : {}),
    ...(filters.reason ? { reason: filters.reason } : {}),
  };
}

/** Number of narrowing filters, so an empty result can offer to clear them. */
export function narrowingCount(filters: RunFilters, locked?: number): number {
  const hasPipeline = (locked ?? filters.pipeline) !== undefined;
  return [
    filters.status !== 'all',
    filters.mine,
    locked === undefined && filters.pipeline !== undefined,
    hasPipeline && filters.branch !== undefined,
    filters.reason !== undefined,
  ].filter(Boolean).length;
}
