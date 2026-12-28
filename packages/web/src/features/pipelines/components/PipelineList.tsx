import { useMemo, useState } from 'react';
import { Workflow } from 'lucide-react';
import { EmptyState, ErrorState, Group, ListSkeleton, LoadMore, Section } from '@/ui';
import { usePipelines } from '../api';
import { filterPipelines } from '../model/pipelines';
import { PipelineRow } from './PipelineRow';

const PAGE = 40;

/** Every pipeline, filtered by the search text on the device. Revealed in pages so 200+ rows stay light. */
export function PipelineList({ search }: { search: string }) {
  const pipelines = usePipelines({ poll: true });
  const matches = useMemo(
    () => filterPipelines(pipelines.data ?? [], search),
    [pipelines.data, search],
  );
  // The visible count resets with the search because the key below remounts the paged part.
  if (pipelines.isPending) return <ListSkeleton rows={7} />;
  if (pipelines.isError && !pipelines.data)
    return <ErrorState error={pipelines.error} onRetry={() => void pipelines.refetch()} />;
  if (matches.length === 0) {
    return (
      <EmptyState
        icon={<Workflow size={26} />}
        title={search ? 'No pipelines match' : 'No pipelines yet'}
        description={
          search
            ? `Nothing is named or foldered like “${search}”.`
            : 'This project has no build pipelines.'
        }
      />
    );
  }
  return (
    <Section title="Most recently run first" count={matches.length}>
      <PagedRows key={search} pipelines={matches} />
    </Section>
  );
}

function PagedRows({ pipelines }: { pipelines: ReturnType<typeof filterPipelines> }) {
  const [visible, setVisible] = useState(PAGE);
  return (
    <>
      <Group>
        {pipelines.slice(0, visible).map((pipeline) => (
          <PipelineRow key={pipeline.id} pipeline={pipeline} />
        ))}
      </Group>
      <LoadMore
        hasMore={visible < pipelines.length}
        loading={false}
        onLoad={() => setVisible((count) => count + PAGE)}
        label="Show more pipelines"
      />
    </>
  );
}
