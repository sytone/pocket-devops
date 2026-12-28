import { useState } from 'react';
import { useParams } from 'react-router';
import { EmptyState, ErrorState, Screen, Skeleton } from '@/ui';
import { usePipeline, useRefresh } from '../api';
import { OpenExternalButton } from '../components/OpenExternalButton';
import { PipelineHeader } from '../components/PipelineHeader';
import { QueueSheet } from '../components/QueueSheet';
import { RunsPanel } from '../components/RunsPanel';
import { useRunFilters } from '../hooks/useRunFilters';

export default function PipelineDetailPage() {
  const id = Number(useParams().id);
  const valid = Number.isInteger(id) && id > 0;
  const pipeline = usePipeline(valid ? id : undefined);
  const filters = useRunFilters(valid ? id : undefined);
  const refresh = useRefresh();
  const [queueOpen, setQueueOpen] = useState(false);

  if (!valid) {
    return (
      <Screen title="Pipeline" back>
        <EmptyState
          title="That is not a pipeline"
          description="The address does not contain a valid pipeline number."
        />
      </Screen>
    );
  }

  const found = pipeline.data;
  return (
    <Screen
      title={found?.name ?? 'Pipeline'}
      subtitle={found ? undefined : `#${id}`}
      back
      actions={<OpenExternalButton url={found?.webUrl} />}
      onRefresh={refresh}
    >
      <Header query={pipeline} onRun={() => setQueueOpen(true)} />
      <RunsPanel state={filters} lockedPipelineId={id} />
      <QueueSheet
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        prefill={{ definitionId: id }}
        lockPipeline
      />
    </Screen>
  );
}

function Header({ query, onRun }: { query: ReturnType<typeof usePipeline>; onRun: () => void }) {
  if (query.isPending && query.fetchStatus !== 'idle') return <Skeleton height={220} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data)
    return (
      <EmptyState title="Pipeline not found" description="It may have been deleted or moved." />
    );
  return <PipelineHeader pipeline={query.data} onRun={onRun} />;
}
