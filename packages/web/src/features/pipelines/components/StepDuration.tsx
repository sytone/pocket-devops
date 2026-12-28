import { formatDuration } from '@/lib/format';
import type { TimelineNode } from '@pocket/shared';
import { useNow } from '../hooks/useNow';
import { nodeElapsedMs } from '../model/timeline';
import { isActiveStatus } from '../model/status';

// Only running steps subscribe to the shared clock, so a finished tree never re-renders each second.
function LiveStepDuration({ node }: { node: TimelineNode }) {
  const ms = nodeElapsedMs(node, useNow());
  return ms === undefined ? null : <>{formatDuration(ms)}</>;
}

/** Time a step took, ticking while it runs. Steps that never ran have nothing to show. */
export function StepDuration({ node }: { node: TimelineNode }) {
  if (isActiveStatus(node.status)) return <LiveStepDuration node={node} />;
  if (node.status === 'skipped' || node.status === 'pending' || node.durationMs === undefined)
    return null;
  return <>{formatDuration(node.durationMs)}</>;
}
