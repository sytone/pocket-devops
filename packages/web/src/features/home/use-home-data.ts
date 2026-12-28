import { usePullRequestList } from '@/features/pullrequests';
import { useRunList } from '@/features/pipelines';
import { useWorkItemList } from '@/features/workitems';

export const PREVIEW_ROWS = 5;

/**
 * Every list the dashboard shows, fetched once so the summary tiles and the sections below
 * them read the same cached results.
 */
export function useHomeData() {
  const assigned = useWorkItemList({
    scope: 'assignedToMe',
    stateFilter: 'open',
    limit: PREVIEW_ROWS,
  });
  const toReview = usePullRequestList({
    status: 'active',
    role: 'reviewingMe',
    limit: PREVIEW_ROWS,
  });
  const myPullRequests = usePullRequestList({
    status: 'active',
    role: 'createdByMe',
    limit: PREVIEW_ROWS,
  });
  const recentRuns = useRunList({ limit: PREVIEW_ROWS });
  const failedRuns = useRunList({
    requestedBy: 'me',
    status: 'completed',
    result: 'failed',
    limit: 10,
  });

  const refreshAll = () =>
    Promise.allSettled([
      assigned.refetch(),
      toReview.refetch(),
      myPullRequests.refetch(),
      recentRuns.refetch(),
      failedRuns.refetch(),
    ]);

  return { assigned, toReview, myPullRequests, recentRuns, failedRuns, refreshAll };
}
