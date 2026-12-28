import { useCurrentUser } from '@/api/meta';
import { useProject } from '@/app/ProjectProvider';
import { PullRequestRow } from '@/features/pullrequests';
import { RunRow } from '@/features/pipelines';
import { WorkItemRow } from '@/features/workitems';
import { routes } from '@/lib/routes';
import { Screen } from '@/ui';
import { GlanceStrip } from '../components/GlanceStrip';
import { HealthBanner } from '../components/HealthBanner';
import { HomeActions } from '../components/HomeActions';
import { PreviewSection } from '../components/PreviewSection';
import { QuickActions } from '../components/QuickActions';
import { firstNameOf, greetingFor } from '../summary';
import { PREVIEW_ROWS, useHomeData } from '../use-home-data';

export default function HomePage() {
  const { project } = useProject();
  const user = useCurrentUser();
  const { assigned, toReview, myPullRequests, recentRuns, failedRuns, refreshAll } = useHomeData();

  const name = firstNameOf(user.data?.displayName);
  const title = name ? `${greetingFor()}, ${name}` : greetingFor();

  return (
    <Screen title={title} subtitle={project} large actions={<HomeActions />} onRefresh={refreshAll}>
      <HealthBanner />
      <GlanceStrip
        assigned={assigned}
        toReview={toReview}
        myPullRequests={myPullRequests}
        failedRuns={failedRuns}
      />

      <PreviewSection
        title="Assigned to me"
        to={routes.workItems({ view: 'mine' })}
        list={assigned}
        limit={PREVIEW_ROWS}
        getKey={(item) => item.id}
        renderRow={(item) => <WorkItemRow item={item} />}
        emptyText="Nothing assigned to you. Enjoy the quiet."
      />
      <PreviewSection
        title="Review requested"
        to={routes.code({ tab: 'prs' })}
        list={toReview}
        limit={PREVIEW_ROWS}
        getKey={(pr) => pr.id}
        renderRow={(pr) => <PullRequestRow pr={pr} />}
        emptyText="No pull requests are waiting for your review."
      />
      <PreviewSection
        title="My pull requests"
        to={routes.code({ tab: 'prs' })}
        list={myPullRequests}
        limit={PREVIEW_ROWS}
        getKey={(pr) => pr.id}
        renderRow={(pr) => <PullRequestRow pr={pr} />}
        emptyText="You have no open pull requests."
      />
      <PreviewSection
        title="Recent runs"
        to={routes.pipelines({ tab: 'runs' })}
        list={recentRuns}
        limit={PREVIEW_ROWS}
        getKey={(run) => run.id}
        renderRow={(run) => <RunRow run={run} />}
        emptyText="No pipeline runs yet."
      />
      <QuickActions />
    </Screen>
  );
}
