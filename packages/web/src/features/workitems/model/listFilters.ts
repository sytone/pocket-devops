import {
  WORK_ITEM_SCOPES,
  WORK_ITEM_SORTS,
  WORK_ITEM_STATE_FILTERS,
  type WorkItemListQuery,
  type WorkItemScope,
} from '@pocket/shared';

export const WORK_VIEWS = ['mine', 'sprint', 'queries', 'backlog'] as const;
export type WorkView = (typeof WORK_VIEWS)[number];

export type StateFilter = (typeof WORK_ITEM_STATE_FILTERS)[number];
export type SortKey = (typeof WORK_ITEM_SORTS)[number];

export const VIEW_LABELS: Record<WorkView, string> = {
  mine: 'Mine',
  sprint: 'Sprint',
  queries: 'Queries',
  backlog: 'Backlog',
};

export const SCOPE_LABELS: Record<WorkItemScope, string> = {
  assignedToMe: 'Assigned to me',
  createdByMe: 'Created by me',
  following: 'Following',
  mentioned: 'Mentioned',
  recent: 'My activity',
  all: 'Everything',
};

export const STATE_FILTER_LABELS: Record<StateFilter, string> = {
  open: 'Open',
  closed: 'Closed',
  all: 'Any state',
};

export const SORT_LABELS: Record<SortKey, string> = {
  changed: 'Recently changed',
  created: 'Newest',
  priority: 'Priority',
  id: 'ID',
};

export const DEFAULT_SCOPE: WorkItemScope = 'assignedToMe';
export const DEFAULT_STATE_FILTER: StateFilter = 'open';
export const DEFAULT_SORT: SortKey = 'changed';

/** Narrows a free-form URL value to one of the allowed values. */
export function oneOf<T extends string>(
  value: string | undefined | null,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export const parseView = (value: string | undefined | null): WorkView =>
  oneOf(value, WORK_VIEWS, 'mine');
export const parseScope = (value: string | undefined | null): WorkItemScope =>
  oneOf(value, WORK_ITEM_SCOPES, DEFAULT_SCOPE);
export const parseStateFilter = (value: string | undefined | null): StateFilter =>
  oneOf(value, WORK_ITEM_STATE_FILTERS, DEFAULT_STATE_FILTER);
export const parseSort = (value: string | undefined | null): SortKey =>
  oneOf(value, WORK_ITEM_SORTS, DEFAULT_SORT);

export interface MineFilters {
  scope: WorkItemScope;
  state: StateFilter;
  type?: string;
  sort: SortKey;
  q: string;
}

/** True when the text is a work item id ("1234" or "#1234"). */
export const isIdQuery = (text: string): boolean => /^#?\d{1,9}$/.test(text.trim());

/**
 * The server query for the "Mine" list. Looking up an id ignores the other filters, because someone
 * typing "#123" wants that item even if it is closed or belongs to somebody else.
 */
export function buildMineQuery(filters: MineFilters): WorkItemListQuery {
  const q = filters.q.trim();
  if (isIdQuery(q)) return { scope: 'all', stateFilter: 'all', q, sort: 'id' };
  return {
    scope: filters.scope,
    stateFilter: filters.state,
    types: filters.type || undefined,
    q: q || undefined,
    sort: filters.sort,
  };
}

/** How many filters differ from the defaults (drives the "Clear" affordance). */
export function countActiveFilters(filters: MineFilters): number {
  return [
    filters.scope !== DEFAULT_SCOPE,
    filters.state !== DEFAULT_STATE_FILTER,
    Boolean(filters.type),
    filters.sort !== DEFAULT_SORT,
    filters.q.trim() !== '',
  ].filter(Boolean).length;
}
