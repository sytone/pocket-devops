import type { RouteObject } from 'react-router';

export { PullRequestRow } from './components/PullRequestRow';
export { PullRequestStatusBadge } from './components/PullRequestStatusBadge';
export { VoteBadge, VoteIcon } from './components/VoteIcon';
export { usePullRequestList } from './api';

/** `/code/repos/*` belongs to the repos feature; this feature owns the PR list and the PR screen. */
export const pullRequestRoutes: RouteObject[] = [
  { path: '/code', lazy: async () => ({ Component: (await import('./pages/CodePage')).default }) },
  {
    path: '/code/pr/:id',
    lazy: async () => ({ Component: (await import('./pages/PullRequestPage')).default }),
  },
];
