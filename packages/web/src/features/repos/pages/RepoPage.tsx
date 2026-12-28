import { useState } from 'react';
import { useParams } from 'react-router';
import { ApiError } from '@/api/client';
import { EmptyState, ErrorState, ListSkeleton, Screen } from '@/ui';
import { useRefreshRepo, useRepo } from '../api';
import { BranchesTab } from '../components/BranchesTab';
import { CommitsTab } from '../components/CommitsTab';
import { FilesTab } from '../components/FilesTab';
import { RefPickerSheet } from '../components/RefPickerSheet';
import { RepoMenu } from '../components/RepoMenu';
import { RepoToolbar } from '../components/RepoToolbar';
import { TagsTab } from '../components/TagsTab';
import { useRepoView } from '../hooks/useRepoView';
import { ROOT } from '../lib/paths';
import { refLabel } from '../lib/version';

/** /code/repos/:repo — files, commits, branches and tags of one repository. */
export default function RepoPage() {
  const { repo = '' } = useParams();
  const detail = useRepo(repo);
  const refresh = useRefreshRepo(repo);
  const defaultBranch = detail.data?.defaultBranch;
  const { view, setTab, setRef, setPath } = useRepoView(defaultBranch);
  const [picking, setPicking] = useState(false);

  const name = detail.data?.name ?? repo;
  // A repository nobody has pushed to has no default branch, so there is nothing to browse yet.
  const browsable = Boolean(defaultBranch) || Boolean(view.ref);

  return (
    <Screen
      back="/code?tab=repos"
      title={name}
      subtitle={detail.data && browsable ? refLabel(view.ref, defaultBranch) : undefined}
      actions={detail.data ? <RepoMenu repo={detail.data} /> : undefined}
      toolbar={
        detail.data && browsable ? (
          <RepoToolbar
            repo={repo}
            defaultBranch={defaultBranch ?? ''}
            selection={view.ref}
            tab={view.tab}
            onTab={setTab}
            onPickRef={() => setPicking(true)}
          />
        ) : undefined
      }
      onRefresh={refresh}
    >
      {detail.isPending ? (
        <ListSkeleton rows={8} />
      ) : detail.isError ? (
        <ErrorState
          error={detail.error}
          onRetry={() => void detail.refetch()}
          title={
            detail.error instanceof ApiError && detail.error.isNotFound
              ? 'Repository not found'
              : undefined
          }
        />
      ) : !browsable ? (
        <EmptyState
          title="This repository is empty"
          description="There is nothing to browse until the first commit is pushed."
        />
      ) : (
        <>
          {view.tab === 'files' && (
            <FilesTab
              repo={repo}
              repoName={name}
              gitRef={view.ref}
              path={view.path}
              onPathChange={setPath}
            />
          )}
          {view.tab === 'commits' && (
            <CommitsTab
              repo={repo}
              gitRef={view.ref}
              path={view.path}
              onClearPath={() => setPath(ROOT)}
            />
          )}
          {view.tab === 'branches' && (
            <BranchesTab repo={repo} defaultBranch={defaultBranch ?? ''} />
          )}
          {view.tab === 'tags' && <TagsTab repo={repo} />}
          <RefPickerSheet
            open={picking}
            onClose={() => setPicking(false)}
            repo={repo}
            value={view.ref}
            defaultBranch={defaultBranch ?? ''}
            onSelect={setRef}
          />
        </>
      )}
    </Screen>
  );
}
