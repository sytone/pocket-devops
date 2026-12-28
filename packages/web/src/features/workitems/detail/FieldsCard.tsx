import type { WorkItemDetail } from '@pocket/shared';
import { Avatar } from '@/ui';
import { PriorityTag } from '../components/PriorityTag';
import { TagChips } from '../components/TagChips';
import type { EditableField } from '../editors/types';
import {
  completedWork,
  effortLabel,
  effortSupport,
  remainingWorkSupport,
  severitySupport,
} from '../model/capabilities';
import { shortPath } from '../model/classification';
import { formatAmount } from '../model/sprint';
import { PRIORITY_LABELS } from '../model/validation';
import { FieldTile } from './FieldTile';
import styles from './FieldsCard.module.css';

interface Props {
  item: WorkItemDetail;
  onEdit: (field: EditableField) => void;
}

/** The editable facts about an item as a two-column grid of tiles. */
export function FieldsCard({ item, onEdit }: Props) {
  const effort = effortSupport(item);
  const remaining = remainingWorkSupport(item);
  const severity = severitySupport(item);
  const completed = completedWork(item);
  const edit = (field: EditableField) => () => onEdit(field);

  return (
    <div className={styles.grid}>
      <FieldTile label="Assigned to" wide onEdit={edit('assignee')} muted={!item.assignedTo}>
        {item.assignedTo ? (
          <>
            <Avatar person={item.assignedTo} size={24} />
            <span>{item.assignedTo.displayName}</span>
          </>
        ) : (
          'Unassigned'
        )}
      </FieldTile>

      <FieldTile label="Priority" onEdit={edit('priority')} muted={!item.priority}>
        {item.priority ? (
          <>
            <PriorityTag priority={item.priority} />
            <span>{PRIORITY_LABELS[item.priority] ?? ''}</span>
          </>
        ) : (
          'Not set'
        )}
      </FieldTile>

      {severity.show && (
        <FieldTile
          label="Severity"
          onEdit={severity.edit ? edit('severity') : undefined}
          muted={!item.severity}
        >
          {item.severity ?? 'Not set'}
        </FieldTile>
      )}

      <FieldTile label="Iteration" onEdit={edit('iteration')}>
        <span title={item.iterationPath}>{shortPath(item.iterationPath)}</span>
      </FieldTile>

      <FieldTile label="Area" onEdit={edit('area')}>
        <span title={item.areaPath}>{shortPath(item.areaPath)}</span>
      </FieldTile>

      {effort.show && (
        <FieldTile
          label={effortLabel(item.type)}
          onEdit={effort.edit ? edit('effort') : undefined}
          muted={item.effort === undefined}
        >
          {item.effort === undefined ? 'Not set' : formatAmount(item.effort)}
        </FieldTile>
      )}

      {remaining.show && (
        <FieldTile
          label="Remaining work"
          onEdit={remaining.edit ? edit('remaining') : undefined}
          muted={item.remainingWork === undefined}
        >
          {item.remainingWork === undefined ? 'Not set' : `${formatAmount(item.remainingWork)} h`}
        </FieldTile>
      )}

      {completed !== undefined && (
        <FieldTile label="Completed work">
          {Number.isNaN(Number(completed)) ? completed : `${formatAmount(Number(completed))} h`}
        </FieldTile>
      )}

      <FieldTile label="Tags" wide onEdit={edit('tags')} muted={item.tags.length === 0}>
        {item.tags.length > 0 ? (
          <TagChips tags={item.tags} max={item.tags.length} wrap />
        ) : (
          'No tags'
        )}
      </FieldTile>
    </div>
  );
}
