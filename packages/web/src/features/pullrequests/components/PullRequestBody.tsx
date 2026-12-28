import type { UseQueryResult } from '@tanstack/react-query';
import type {
  CommitSummary,
  PolicyEvaluation,
  PullRequestChanges,
  PullRequestDetail,
  PullRequestThread,
} from '@pocket/shared';
import type { DiffRoute } from '../hooks/useDiffRoute';
import type { PrTab } from '../model/tabs';
import { ChecksTab } from './ChecksTab';
import { CommentsTab } from './CommentsTab';
import { CommitsTab } from './CommitsTab';
import { FilesTab } from './FilesTab';
import { OverviewTab } from './OverviewTab';
import { PullRequestHeader } from './PullRequestHeader';

/** The queries behind the tabs, owned by the page so tab counts and tab content share one cache entry. */
export interface PullRequestData {
  threads: UseQueryResult<PullRequestThread[]>;
  policies: UseQueryResult<PolicyEvaluation[]>;
  changes: UseQueryResult<PullRequestChanges>;
  commits: UseQueryResult<CommitSummary[]>;
}

interface PullRequestBodyProps {
  pr: PullRequestDetail;
  tab: PrTab;
  data: PullRequestData;
  route: DiffRoute;
  currentUserId?: string;
  onOpenTab: (tab: PrTab) => void;
}

/** Header block plus the content of the selected tab. */
export function PullRequestBody({
  pr,
  tab,
  data,
  route,
  currentUserId,
  onOpenTab,
}: PullRequestBodyProps) {
  return (
    <>
      <PullRequestHeader pr={pr} />
      {tab === 'overview' && (
        <OverviewTab
          pr={pr}
          policies={data.policies}
          threads={data.threads}
          currentUserId={currentUserId}
          onOpenTab={onOpenTab}
        />
      )}
      {tab === 'files' && (
        <FilesTab
          prId={pr.id}
          changes={data.changes}
          threads={data.threads.data ?? []}
          route={route}
        />
      )}
      {tab === 'comments' && (
        <CommentsTab
          prId={pr.id}
          query={data.threads}
          onOpenAnchor={(thread) =>
            thread.anchor && route.open({ file: thread.anchor.filePath, thread: thread.id })
          }
        />
      )}
      {tab === 'commits' && <CommitsTab query={data.commits} repo={pr.repo.name} />}
      {tab === 'checks' && <ChecksTab query={data.policies} />}
    </>
  );
}
