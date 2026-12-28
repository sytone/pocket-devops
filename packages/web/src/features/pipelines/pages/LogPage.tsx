import { useEffect } from 'react';
import { useParams } from 'react-router';
import { EmptyState, ListSkeleton, Screen } from '@/ui';
import { useRun, useTimeline } from '../api';
import { LogLoader } from '../components/LogLoader';
import { LogToolbar } from '../components/LogToolbar';
import { planForStatus } from '../model/logWindow';
import { isActiveStatus } from '../model/status';
import { findNodeByLogId } from '../model/timeline';
import styles from './LogPage.module.css';

export default function LogPage() {
  const params = useParams();
  const runId = Number(params.id);
  const logId = Number(params.logId);
  if (!Number.isInteger(runId) || runId <= 0 || !Number.isInteger(logId) || logId < 0) {
    return (
      <Screen title="Log" back>
        <EmptyState
          title="That is not a log"
          description="The address does not contain a valid run and log."
        />
      </Screen>
    );
  }
  return <LogScreen runId={runId} logId={logId} />;
}

function LogScreen({ runId, logId }: { runId: number; logId: number }) {
  const run = useRun(runId);
  const timeline = useTimeline(runId, isActiveStatus(run.data?.status));
  const step = findNodeByLogId(timeline.data, logId);

  // Moving between failed steps keeps this screen mounted: start the next log from its top.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [logId]);

  // How to open the log depends on the step's state, so wait for the timeline (a failed timeline just opens at the top).
  const ready = !timeline.isPending;
  const subtitle = run.data
    ? `${run.data.pipeline.name} #${run.data.buildNumber}`
    : `Run #${runId}`;

  return (
    <Screen title={step?.name ?? 'Log'} subtitle={subtitle} back bleed>
      <div className={styles.pad}>
        <LogToolbar runId={runId} logId={logId} step={step} timeline={timeline.data} />
      </div>
      {ready ? (
        <LogLoader
          key={`${runId}:${logId}`}
          runId={runId}
          logId={logId}
          plan={planForStatus(step?.status)}
          live={step?.status === 'running'}
        />
      ) : (
        <div className={styles.pad}>
          <ListSkeleton rows={8} />
        </div>
      )}
    </Screen>
  );
}
