import type { RunDetail } from '@pocket/shared';
import { ErrorState, ListSkeleton } from '@/ui';
import { useTimeline } from '../api';
import { isActiveStatus } from '../model/status';
import { StageTree } from './StageTree';

export function StagesTab({ run }: { run: RunDetail }) {
  const timeline = useTimeline(run.id, isActiveStatus(run.status));
  if (timeline.isPending) return <ListSkeleton rows={4} />;
  if (!timeline.data)
    return <ErrorState error={timeline.error} onRetry={() => void timeline.refetch()} />;
  return <StageTree runId={run.id} timeline={timeline.data} />;
}
