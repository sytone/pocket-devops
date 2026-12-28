import { useCallback, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import type { RunDetail } from '@pocket/shared';
import { ApiError } from '@/api/client';
import { EmptyState, ErrorState, Screen, Skeleton, Tabs } from '@/ui';
import { pipelineKeys, useRefresh, useRun } from '../api';
import { CancelRunSheet } from '../components/CancelRunSheet';
import { ChangesTab } from '../components/ChangesTab';
import { FilesTab } from '../components/FilesTab';
import { OpenExternalButton } from '../components/OpenExternalButton';
import { QueueSheet } from '../components/QueueSheet';
import { RunHeader } from '../components/RunHeader';
import { StagesTab } from '../components/StagesTab';
import { SummaryTab } from '../components/SummaryTab';
import { TestsTab } from '../components/TestsTab';
import { rerunPrefill } from '../model/run';
import { parseRunTab, RUN_TABS, type RunTab } from '../model/runTabs';
import { isActiveStatus } from '../model/status';

export default function RunDetailPage() {
  const id = Number(useParams().id);
  if (!Number.isInteger(id) || id <= 0) {
    return (
      <Screen title="Run" back>
        <EmptyState
          title="That is not a run"
          description="The address does not contain a valid run number."
        />
      </Screen>
    );
  }
  return <RunScreen id={id} />;
}

function RunScreen({ id }: { id: number }) {
  const run = useRun(id);
  const refresh = useRefresh(pipelineKeys.run(id));
  const [params, setParams] = useSearchParams();
  const tab = parseRunTab(params.get('tab'));
  const selectTab = useCallback(
    (next: RunTab) =>
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          if (next === 'summary') copy.delete('tab');
          else copy.set('tab', next);
          return copy;
        },
        { replace: true },
      ),
    [setParams],
  );

  const data = run.data;
  return (
    <Screen
      title={data?.pipeline.name ?? 'Run'}
      subtitle={data ? `#${data.buildNumber}` : `#${id}`}
      back
      actions={<OpenExternalButton url={data?.webUrl} />}
      toolbar={
        data && <Tabs options={RUN_TABS} value={tab} onChange={selectTab} label="Run sections" />
      }
      onRefresh={refresh}
    >
      {run.isPending && <Skeleton height={320} />}
      {run.isError && !data && <RunError error={run.error} onRetry={() => void run.refetch()} />}
      {data && <RunBody run={data} tab={tab} />}
    </Screen>
  );
}

function RunError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (error instanceof ApiError && error.isNotFound) {
    return (
      <EmptyState
        title="Run not found"
        description="It may have been deleted, or it belongs to another project."
      />
    );
  }
  return <ErrorState error={error} onRetry={onRetry} />;
}

function RunBody({ run, tab }: { run: RunDetail; tab: RunTab }) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rerunOpen, setRerunOpen] = useState(false);
  const rerun = useMemo(() => rerunPrefill(run), [run]);
  const active = isActiveStatus(run.status);

  return (
    <>
      <RunHeader
        run={run}
        onCancel={() => setCancelOpen(true)}
        onRerun={() => setRerunOpen(true)}
      />
      {tab === 'summary' && <SummaryTab run={run} />}
      {tab === 'stages' && <StagesTab run={run} />}
      {tab === 'changes' && <ChangesTab runId={run.id} repo={run.repo?.name} />}
      {tab === 'tests' && <TestsTab runId={run.id} active={active} />}
      {tab === 'files' && <FilesTab runId={run.id} active={active} />}
      <CancelRunSheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        runId={run.id}
        label={`${run.pipeline.name} #${run.buildNumber}`}
      />
      <QueueSheet
        open={rerunOpen}
        onClose={() => setRerunOpen(false)}
        prefill={rerun}
        lockPipeline
      />
    </>
  );
}
