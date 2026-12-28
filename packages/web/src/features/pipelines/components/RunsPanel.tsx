import { SearchX } from 'lucide-react';
import { Button, EmptyState } from '@/ui';
import type { RunFilterState } from '../hooks/useRunFilters';
import { RunFilterBar } from './RunFilterBar';
import { RunList } from './RunList';
import styles from './RunsPanel.module.css';

interface RunsPanelProps {
  state: RunFilterState;
  /** Set on a pipeline's own screen: the list is already about that pipeline. */
  lockedPipelineId?: number;
}

/** Secondary filters plus the run list they drive. Shared by the Pipelines tab and a pipeline's screen. */
export function RunsPanel({ state, lockedPipelineId }: RunsPanelProps) {
  const empty =
    state.narrowing > 0 ? (
      <EmptyState
        icon={<SearchX size={26} />}
        title="No runs match"
        description="Try fewer filters to see more runs."
        action={
          <Button variant="secondary" onClick={state.reset}>
            Clear filters
          </Button>
        }
      />
    ) : undefined;

  return (
    <div className={styles.panel}>
      <RunFilterBar state={state} lockedPipelineId={lockedPipelineId} />
      <RunList query={state.query} empty={empty} hidePipeline={lockedPipelineId !== undefined} />
    </div>
  );
}
