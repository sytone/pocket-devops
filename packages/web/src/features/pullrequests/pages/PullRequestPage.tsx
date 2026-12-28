import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { EmptyState, QueryView, Screen, Skeleton, Tabs, type TabOption } from '@/ui';
import { useCurrentUser } from '@/api/meta';
import { cx } from '@/lib/cx';
import { useUrlParam } from '@/lib/url-state';
import {
  refreshPullRequest,
  useChanges,
  useCommits,
  usePolicies,
  usePullRequest,
  useThreads,
} from '../api';
import { ActionBar } from '../components/ActionBar';
import { LinkActions } from '../components/LinkActions';
import { PullRequestBody } from '../components/PullRequestBody';
import { useDiffRoute } from '../hooks/useDiffRoute';
import { actionAvailability, hasAnyAction } from '../model/actions';
import { countChanges } from '../model/files';
import { countPolicies } from '../model/policies';
import { asPrTab, type PrTab } from '../model/tabs';
import { countThreads } from '../model/threads';
import styles from './PullRequestPage.module.css';

function DetailSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden>
      <Skeleton height={28} width="80%" />
      <Skeleton height={18} width="55%" />
      <Skeleton height={44} />
      <Skeleton height={120} />
    </div>
  );
}

function PullRequestScreen({ id }: { id: number }) {
  const client = useQueryClient();
  const [rawTab, setTab] = useUrlParam<string>('tab', 'overview');
  const tab = asPrTab(rawTab);
  const route = useDiffRoute();
  const me = useCurrentUser();

  const detail = usePullRequest(id);
  const threads = useThreads(id);
  const policies = usePolicies(id);
  const changes = useChanges(id, route.iteration);
  const commits = useCommits(id);

  const pr = detail.data;
  const availability = pr ? actionAvailability(pr, policies.data) : undefined;
  const showBar = pr !== undefined && availability !== undefined && hasAnyAction(availability);

  const options: TabOption<PrTab>[] = [
    { value: 'overview', label: 'Overview' },
    {
      value: 'files',
      label: 'Files',
      count: changes.data ? countChanges(changes.data.changes).total : undefined,
    },
    {
      value: 'comments',
      label: 'Comments',
      count: threads.data ? countThreads(threads.data).active : undefined,
    },
    { value: 'commits', label: 'Commits', count: commits.data?.length },
    {
      value: 'checks',
      label: 'Checks',
      count: policies.data ? countPolicies(policies.data).blocking : undefined,
    },
  ];

  const changeTab = (next: PrTab) => {
    setTab(next);
    window.scrollTo?.({ top: 0 });
  };

  return (
    <>
      <Screen
        title={`!${id}`}
        subtitle={pr?.repo.name}
        back
        actions={pr && <LinkActions title={`!${id} ${pr.title}`} url={pr.webUrl} />}
        toolbar={
          pr && (
            <Tabs
              label="Pull request sections"
              options={options}
              value={tab}
              onChange={changeTab}
            />
          )
        }
        onRefresh={() => refreshPullRequest(client, id)}
      >
        <QueryView query={detail} skeleton={<DetailSkeleton />}>
          {(data) => (
            <div className={cx(styles.body, showBar && styles.withBar)}>
              <PullRequestBody
                pr={data}
                tab={tab}
                data={{ threads, policies, changes, commits }}
                route={route}
                currentUserId={me.data?.id}
                onOpenTab={changeTab}
              />
            </div>
          )}
        </QueryView>
      </Screen>
      {showBar && <ActionBar pr={pr} availability={availability} />}
    </>
  );
}

/** `/code/pr/:id`: one pull request, project-wide id, with Overview, Files, Comments, Commits and Checks. */
export default function PullRequestPage() {
  const { id: rawId } = useParams();
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return (
      <Screen title="Pull request" back>
        <EmptyState
          title="Pull request not found"
          description="That address does not point to a valid pull request id."
        />
      </Screen>
    );
  }
  return <PullRequestScreen id={id} />;
}
