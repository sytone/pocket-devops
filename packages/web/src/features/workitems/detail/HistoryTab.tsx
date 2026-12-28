import { History } from 'lucide-react';
import { useMemo } from 'react';
import { EmptyState, QueryView, Skeleton } from '@/ui';
import { useHistory } from '../api';
import { buildHistory } from '../model/history';
import { HistoryEntryCard } from './HistoryEntryCard';
import styles from './HistoryTab.module.css';

function HistorySkeleton() {
  return (
    <div className={styles.timeline} role="status" aria-label="Loading history">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className={styles.skeleton}>
          <Skeleton width={28} height={28} radius="50%" />
          <Skeleton height={72} radius={16} />
        </div>
      ))}
    </div>
  );
}

interface Props {
  workItemId: number;
  /** The item's own changed time, used for the newest revision whose date is a placeholder. */
  changedDate: string;
}

/** Every revision of the item, newest first. */
export function HistoryTab({ workItemId, changedDate }: Props) {
  const history = useHistory(workItemId);
  const entries = useMemo(
    () => (history.data ? buildHistory(history.data, changedDate) : []),
    [history.data, changedDate],
  );

  return (
    <QueryView
      query={history}
      skeleton={<HistorySkeleton />}
      isEmpty={() => entries.length === 0}
      empty={
        <EmptyState
          icon={<History size={26} />}
          title="No history yet"
          description="Changes to this item will be listed here."
        />
      }
    >
      {() => (
        <ol className={styles.timeline}>
          {entries.map((entry) => (
            <HistoryEntryCard key={entry.key} entry={entry} />
          ))}
        </ol>
      )}
    </QueryView>
  );
}
