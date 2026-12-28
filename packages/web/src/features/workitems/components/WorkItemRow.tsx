import type { CSSProperties } from 'react';
import type { WorkItemSummary } from '@pocket/shared';
import { routes } from '@/lib/routes';
import { Avatar, ListRow, RelativeTime } from '@/ui';
import { PriorityTag } from './PriorityTag';
import { StateLabel } from './StateLabel';
import { TagChips } from './TagChips';
import { WorkItemTypeIcon } from './WorkItemTypeIcon';
import styles from './WorkItemRow.module.css';

interface Props {
  item: WorkItemSummary;
  /** Hide the assignee, for lists that are already about one person. */
  showAssignee?: boolean;
}

const MAX_INDENT = 4;

/** One work item in a list: type, "#id title", state, priority, tags, change time and assignee. */
export function WorkItemRow({ item, showAssignee = true }: Props) {
  const depth = Math.min(item.indent ?? 0, MAX_INDENT);
  const row = (
    <ListRow
      to={routes.workItem(item.id)}
      wrap
      leading={<WorkItemTypeIcon type={item.type} size={28} />}
      title={
        <>
          <span className={styles.id}>#{item.id}</span> {item.title}
        </>
      }
      meta={
        <>
          <StateLabel type={item.type} state={item.state} />
          <PriorityTag priority={item.priority} />
          <TagChips tags={item.tags} />
          <RelativeTime value={item.changedDate} />
        </>
      }
      trailing={
        showAssignee && item.assignedTo ? <Avatar person={item.assignedTo} size={24} /> : undefined
      }
    />
  );

  if (depth === 0) return row;
  return (
    <div className={styles.indented} style={{ '--depth': depth } as CSSProperties}>
      {row}
    </div>
  );
}
