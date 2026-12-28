import { Pencil } from 'lucide-react';
import type { WorkItemDetail } from '@pocket/shared';
import { StateBadge } from '../components/StateLabel';
import { WorkItemTypeIcon } from '../components/WorkItemTypeIcon';
import styles from './DetailHeader.module.css';

interface Props {
  item: WorkItemDetail;
  onEditTitle: () => void;
  onEditState: () => void;
}

/** Type, id, the title (tap to rename) and the state (tap to move). */
export function DetailHeader({ item, onEditTitle, onEditState }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.kicker}>
        <WorkItemTypeIcon type={item.type} size={24} />
        <span className={styles.type}>{item.type}</span>
        <span className={styles.id}>#{item.id}</span>
      </div>

      <button
        type="button"
        className={styles.titleButton}
        onClick={onEditTitle}
        aria-label="Edit title"
      >
        <h2 className={styles.title}>{item.title}</h2>
        <Pencil size={16} className={styles.pencil} aria-hidden />
      </button>

      <div className={styles.stateRow}>
        <button
          type="button"
          className={styles.state}
          onClick={onEditState}
          aria-label={`State ${item.state}. Change state`}
        >
          <StateBadge type={item.type} state={item.state} />
          <span className={styles.change}>Change</span>
        </button>
        {item.reason && <span className={styles.reason}>Reason: {item.reason}</span>}
      </div>
    </header>
  );
}
