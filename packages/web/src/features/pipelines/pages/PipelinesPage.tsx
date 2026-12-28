import { Play } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Fab, Screen, SearchField, Segmented, type TabOption } from '@/ui';
import { useRefresh } from '../api';
import { PipelineList } from '../components/PipelineList';
import { QueueSheet } from '../components/QueueSheet';
import { RunsPanel } from '../components/RunsPanel';
import { StatusFilters } from '../components/StatusFilters';
import { useRunFilters } from '../hooks/useRunFilters';

type Tab = 'runs' | 'pipelines';

const TABS: TabOption<Tab>[] = [
  { value: 'runs', label: 'Runs' },
  { value: 'pipelines', label: 'Pipelines' },
];

export default function PipelinesPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'pipelines' ? 'pipelines' : 'runs';
  const search = params.get('q') ?? '';
  const filters = useRunFilters();
  const refresh = useRefresh();
  const [queueOpen, setQueueOpen] = useState(false);

  const setParam = (key: string, value: string | undefined) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const toolbar = (
    <>
      <Segmented<Tab>
        label="Show"
        options={TABS}
        value={tab}
        onChange={(value) => setParam('tab', value === 'runs' ? undefined : value)}
      />
      {tab === 'runs' ? (
        <StatusFilters state={filters} />
      ) : (
        <SearchField
          value={search}
          onChange={(value) => setParam('q', value.trim() || undefined)}
          placeholder="Search pipelines"
          debounceMs={200}
        />
      )}
    </>
  );

  return (
    <Screen
      title="Pipelines"
      large
      toolbar={toolbar}
      onRefresh={refresh}
      floating={
        <Fab label="Run pipeline" icon={<Play size={20} />} onClick={() => setQueueOpen(true)} />
      }
    >
      {tab === 'runs' ? <RunsPanel state={filters} /> : <PipelineList search={search} />}
      <QueueSheet open={queueOpen} onClose={() => setQueueOpen(false)} />
    </Screen>
  );
}
