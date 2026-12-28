import { useMemo, useState } from 'react';
import type { RunTimeline } from '@pocket/shared';
import { EmptyState } from '@/ui';
import { buildStageViews, defaultExpandedIds, type StageView } from '../model/timeline';
import { RetryStageSheet } from './RetryStageSheet';
import { StageSection } from './StageSection';
import styles from './StageTree.module.css';

/** Stage → job → step hierarchy of a run. Failed and running stages open by themselves; taps override that. */
export function StageTree({ runId, timeline }: { runId: number; timeline: RunTimeline }) {
  const views = useMemo(() => buildStageViews(timeline), [timeline]);
  const defaults = useMemo(() => defaultExpandedIds(views), [views]);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [retrying, setRetrying] = useState<StageView>();

  if (views.length === 0) {
    return (
      <EmptyState
        title="No stages yet"
        description="Azure DevOps has not reported any stages for this run. Check back in a moment."
      />
    );
  }

  const isOpen = (id: string) => overrides[id] ?? defaults.has(id);
  return (
    <div className={styles.tree}>
      {views.map((stage) => (
        <StageSection
          key={stage.id}
          runId={runId}
          stage={stage}
          open={isOpen(stage.id)}
          onToggle={() =>
            setOverrides((current) => ({ ...current, [stage.id]: !isOpen(stage.id) }))
          }
          onRetry={setRetrying}
        />
      ))}
      <RetryStageSheet runId={runId} stage={retrying} onClose={() => setRetrying(undefined)} />
    </div>
  );
}
