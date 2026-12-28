import { PR_ROLES, PR_STATUS_FILTERS, type PullRequestListQuery } from '@pocket/shared';

export type RoleFilter = (typeof PR_ROLES)[number];
export type StatusFilter = (typeof PR_STATUS_FILTERS)[number];

export const DEFAULT_ROLE: RoleFilter = 'any';
export const DEFAULT_STATUS: StatusFilter = 'active';

export const ROLE_OPTIONS: readonly { value: RoleFilter; label: string }[] = [
  { value: 'any', label: 'All' },
  { value: 'createdByMe', label: 'Mine' },
  { value: 'reviewingMe', label: 'To review' },
];

export const STATUS_OPTIONS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'abandoned', label: 'Abandoned' },
  { value: 'all', label: 'All' },
];

export const asRole = (value: string | undefined): RoleFilter =>
  PR_ROLES.find((role) => role === value) ?? DEFAULT_ROLE;

export const asStatus = (value: string | undefined): StatusFilter =>
  PR_STATUS_FILTERS.find((status) => status === value) ?? DEFAULT_STATUS;

export interface ListFilters {
  role: RoleFilter;
  status: StatusFilter;
  repo?: string;
  q?: string;
}

export const PAGE_SIZE = 30;

/** The query sent to the gateway; empty search and repository are left out. */
export function toListQuery(filters: ListFilters): PullRequestListQuery {
  const q = filters.q?.trim();
  return {
    status: filters.status,
    role: filters.role,
    ...(filters.repo ? { repo: filters.repo } : {}),
    ...(q ? { q } : {}),
    limit: PAGE_SIZE,
  };
}

/** Anything narrower than the default view. */
export const hasNarrowingFilters = (filters: ListFilters): boolean =>
  filters.role !== DEFAULT_ROLE ||
  filters.status !== DEFAULT_STATUS ||
  Boolean(filters.repo) ||
  Boolean(filters.q?.trim());

export interface EmptyCopy {
  title: string;
  description: string;
}

/** "To review", active, unfiltered: an empty list here is good news. */
export const isReviewQueue = (filters: ListFilters): boolean =>
  filters.role === 'reviewingMe' &&
  filters.status === 'active' &&
  !filters.repo &&
  !filters.q?.trim();

/** Empty list wording; reviewing with nothing pending is good news and says so. */
export function emptyCopy(filters: ListFilters): EmptyCopy {
  if (isReviewQueue(filters)) {
    return {
      title: "You're all caught up",
      description: 'No active pull requests are waiting for your review.',
    };
  }
  if (filters.q?.trim()) {
    return {
      title: 'No matches',
      description: 'No pull requests match this search. Try a title, or a number like 123.',
    };
  }
  if (hasNarrowingFilters(filters)) {
    return { title: 'No pull requests', description: 'Nothing matches these filters.' };
  }
  return { title: 'No active pull requests', description: 'Open pull requests will show up here.' };
}
