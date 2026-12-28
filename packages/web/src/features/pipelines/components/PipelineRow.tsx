import type { PipelineSummary } from '@pocket/shared';
import { Badge, ListRow, RelativeTime } from '@/ui';
import { folderLabel, queueStatusLabel } from '../model/pipelines';
import { runStartedAt } from '../model/run';
import { RunStatusBadge } from './RunStatusBadge';
import styles from './PipelineRow.module.css';

/** Badges describing the definition itself: how it is authored and whether it accepts runs. */
export function PipelineBadges({ pipeline }: { pipeline: PipelineSummary }) {
  const queueLabel = queueStatusLabel(pipeline.queueStatus);
  return (
    <>
      <Badge tone="info">{pipeline.kind === 'yaml' ? 'YAML' : 'Classic'}</Badge>
      {queueLabel && (
        <Badge tone={pipeline.queueStatus === 'disabled' ? 'danger' : 'warning'}>
          {queueLabel}
        </Badge>
      )}
    </>
  );
}

/** One pipeline definition: name, folder, kind, and how its latest run went. */
export function PipelineRow({ pipeline }: { pipeline: PipelineSummary }) {
  const { latestRun } = pipeline;
  const folder = folderLabel(pipeline.folder);
  return (
    <ListRow
      to={`/pipelines/def/${pipeline.id}`}
      title={pipeline.name}
      subtitle={folder || 'Root folder'}
      meta={<PipelineBadges pipeline={pipeline} />}
      trailing={
        latestRun ? (
          <span className={styles.latest}>
            <RunStatusBadge status={latestRun.status} short />
            <span className={styles.when}>
              <RelativeTime value={runStartedAt(latestRun)} />
            </span>
          </span>
        ) : (
          <span className={styles.when}>No runs</span>
        )
      }
    />
  );
}
