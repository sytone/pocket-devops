import { Bug } from 'lucide-react';
import { Badge, Group, ListRow, Section } from '@/ui';
import { useRunWorkItems } from '../api';
import { workItemPath } from '../model/links';

/** Work items linked to the run. Quiet when the request fails or there are none: the rest of the summary stands alone. */
export function LinkedWorkItems({ runId }: { runId: number }) {
  const { data } = useRunWorkItems(runId);
  if (!data || data.length === 0) return null;
  return (
    <Section title="Linked work items" count={data.length}>
      <Group>
        {data.map((item) => (
          <ListRow
            key={item.id}
            to={workItemPath(item.id)}
            leading={<Bug size={20} aria-hidden />}
            title={item.title ?? `Work item ${item.id}`}
            subtitle={`#${item.id}${item.type ? ` · ${item.type}` : ''}`}
            trailing={item.state ? <Badge tone="neutral">{item.state}</Badge> : undefined}
            wrap
          />
        ))}
      </Group>
    </Section>
  );
}
