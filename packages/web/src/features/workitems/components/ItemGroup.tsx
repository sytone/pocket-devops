import { useState } from 'react';
import type { WorkItemSummary } from '@pocket/shared';
import { Group } from '@/ui';
import { ShowMore } from './ShowMore';
import { WorkItemRow } from './WorkItemRow';

interface Props {
  items: readonly WorkItemSummary[];
  /** Rows revealed at first and with each "show more". */
  chunk?: number;
  showAssignee?: boolean;
}

/** A card of work item rows that reveals itself a chunk at a time, so hundreds of items stay quick. */
export function ItemGroup({ items, chunk = 25, showAssignee = true }: Props) {
  const [visible, setVisible] = useState(chunk);
  const shown = items.slice(0, visible);
  const left = items.length - shown.length;

  return (
    <Group>
      {shown.map((item) => (
        <WorkItemRow key={item.id} item={item} showAssignee={showAssignee} />
      ))}
      {left > 0 && (
        <ShowMore step={chunk} left={left} onClick={() => setVisible((count) => count + chunk)} />
      )}
    </Group>
  );
}
