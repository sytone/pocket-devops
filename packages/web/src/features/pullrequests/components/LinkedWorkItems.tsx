import type { LinkedWorkItem } from '@pocket/shared';
import { Badge, Group, ListRow, Section } from '@/ui';
import { routes } from '@/lib/routes';
import { workItemStateTone } from '../model/workItems';

/** Work items this pull request is linked to; each opens the work item screen. */
export function LinkedWorkItems({ items }: { items: readonly LinkedWorkItem[] }) {
  if (items.length === 0) return null;
  return (
    <Section title="Work items" count={items.length}>
      <Group>
        {items.map((item) => (
          <ListRow
            key={item.id}
            wrap
            to={routes.workItem(item.id)}
            title={item.title ?? `Work item ${item.id}`}
            subtitle={[item.type, `#${item.id}`].filter(Boolean).join(' · ')}
            trailing={
              item.state ? (
                <Badge tone={workItemStateTone(item.state)}>{item.state}</Badge>
              ) : undefined
            }
          />
        ))}
      </Group>
    </Section>
  );
}
