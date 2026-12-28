import { Link2 } from 'lucide-react';
import { useMemo } from 'react';
import type { WorkItemDetail } from '@pocket/shared';
import { EmptyState } from '@/ui';
import { groupRelations } from '../model/relations';
import { LinkGroup } from './LinkGroup';

/** Everything the item is linked to, grouped by relation. Attachments live on the Files tab. */
export function LinksTab({ item }: { item: WorkItemDetail }) {
  const groups = useMemo(() => groupRelations(item.relations), [item.relations]);

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<Link2 size={26} />}
        title="No links"
        description="Parents, children, pull requests, commits and builds linked to this item show up here."
      />
    );
  }
  return (
    <>
      {groups.map((group) => (
        <LinkGroup key={group.key} group={group} />
      ))}
    </>
  );
}
