import type { WorkItemDetail } from '@pocket/shared';
import { Avatar, Group, ListRow, RelativeTime, Section } from '@/ui';

/** Who created and last changed the item, and when. */
export function ActivityFacts({ item }: { item: WorkItemDetail }) {
  if (!item.createdBy && !item.changedBy) return null;
  return (
    <Section title="Activity">
      <Group>
        {item.createdBy && (
          <ListRow
            leading={<Avatar person={item.createdBy} size={32} />}
            title={item.createdBy.displayName}
            subtitle={
              <>
                Created <RelativeTime value={item.createdDate} />
              </>
            }
          />
        )}
        {item.changedBy && (
          <ListRow
            leading={<Avatar person={item.changedBy} size={32} />}
            title={item.changedBy.displayName}
            subtitle={
              <>
                Last changed <RelativeTime value={item.changedDate} />
                {item.resolvedReason ? ` · ${item.resolvedReason}` : ''}
              </>
            }
          />
        )}
      </Group>
    </Section>
  );
}
