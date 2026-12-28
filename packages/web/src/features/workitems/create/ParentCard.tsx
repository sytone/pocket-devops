import { X } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Group, IconButton, ListRow, Section, Skeleton } from '@/ui';
import { useWorkItem } from '../api';
import { WorkItemTypeIcon } from '../components/WorkItemTypeIcon';
import styles from './ParentCard.module.css';

interface Props {
  parentId: number;
  onRemove: () => void;
}

/** True when the parent id from the URL is known not to exist, so creating under it would fail. */
export function useParentMissing(parentId: number | undefined): boolean {
  const query = useWorkItem(parentId ?? 0);
  return parentId !== undefined && query.error instanceof ApiError && query.error.isNotFound;
}

/** The item the new one will be linked under. Static (not a link) so a half-written form is never left by accident. */
export function ParentCard({ parentId, onRemove }: Props) {
  const parent = useWorkItem(parentId);
  const missing = parent.error instanceof ApiError && parent.error.isNotFound;

  return (
    <Section title="Parent">
      <Group>
        {parent.data ? (
          <ListRow
            leading={<WorkItemTypeIcon type={parent.data.type} size={28} />}
            title={
              <>
                <span className={styles.id}>#{parent.data.id}</span> {parent.data.title}
              </>
            }
            subtitle={`${parent.data.type} · ${parent.data.state}`}
            wrap
            trailing={<RemoveButton onRemove={onRemove} />}
          />
        ) : parent.isPending ? (
          <div className={styles.loading}>
            <Skeleton width={28} height={28} radius={8} />
            <Skeleton width="60%" height={14} />
          </div>
        ) : (
          <ListRow
            title={`Work item #${parentId}`}
            subtitle={
              missing
                ? 'Not found. Remove it to create without a parent.'
                : 'Details could not be loaded; it will still be linked.'
            }
            trailing={<RemoveButton onRemove={onRemove} />}
          />
        )}
      </Group>
      <p className={styles.note}>The new item will be linked as a child of #{parentId}.</p>
    </Section>
  );
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <IconButton label="Remove parent" onClick={onRemove}>
      <X size={18} />
    </IconButton>
  );
}
