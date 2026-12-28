import { useParams } from 'react-router';
import { ErrorState, ListSkeleton, Screen, Skeleton } from '@/ui';
import { useCommit, useRefreshRepo } from '../api';
import { CommitDetailView } from '../components/commit/CommitDetailView';
import { CommitMenu } from '../components/commit/CommitMenu';
import { useBack } from '../hooks/useBack';
import { repoUrl } from '../lib/urls';
import { shortSha } from '../lib/version';

/** /code/repos/:repo/commit/:commitId — message, people, parents and the changed files with their diffs. */
export default function CommitPage() {
  const { repo = '', commitId = '' } = useParams();
  const commit = useCommit(repo, commitId);
  const refresh = useRefreshRepo(repo);
  const back = useBack(repoUrl(repo, { tab: 'commits' }));

  return (
    <Screen
      back={back}
      title={`Commit ${shortSha(commitId)}`}
      subtitle={repo}
      actions={commit.data ? <CommitMenu commit={commit.data} /> : undefined}
      onRefresh={refresh}
    >
      {commit.data ? (
        <CommitDetailView repo={repo} commit={commit.data} />
      ) : commit.isError ? (
        <ErrorState
          error={commit.error}
          onRetry={() => void commit.refetch()}
          title="Could not open this commit"
        />
      ) : (
        <>
          <Skeleton height={26} width="80%" />
          <ListSkeleton rows={3} />
        </>
      )}
    </Screen>
  );
}
