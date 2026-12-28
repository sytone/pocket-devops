import { ChevronDown, ExternalLink } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { FileChange } from '@pocket/shared';
import { cx } from '@/lib/cx';
import { splitDisplayPath } from '../lib/changes';
import { ChangeTypeIcon } from './ChangeTypeIcon';
import styles from './ChangedFileItem.module.css';

export interface DiffStat {
  additions: number;
  deletions: number;
}

interface ChangedFileItemProps {
  change: FileChange;
  open: boolean;
  onToggle: () => void;
  stat?: DiffStat;
  /** Link to the file as it is at this version; omitted when the file no longer exists there. */
  fileHref?: string;
  /** The expanded content, usually the file's diff. */
  children: ReactNode;
}

/** One changed file: a tappable header that expands to the file's diff. */
export function ChangedFileItem({
  change,
  open,
  onToggle,
  stat,
  fileHref,
  children,
}: ChangedFileItemProps) {
  const panelId = useId();
  const { dir, name } = splitDisplayPath(change.path);
  const renamedFrom =
    change.changeType === 'rename' && change.originalPath ? change.originalPath : undefined;

  return (
    <div className={styles.item}>
      <button
        type="button"
        className={styles.head}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <ChangeTypeIcon type={change.changeType} />
        <span className={styles.names}>
          <span className={styles.name}>{name}</span>
          {dir && <span className={styles.dir}>{dir}</span>}
          {renamedFrom && <span className={styles.dir}>from {renamedFrom}</span>}
        </span>
        {stat && (
          <span
            className={styles.stat}
            aria-label={`${stat.additions} lines added, ${stat.deletions} removed`}
          >
            <span className={styles.add}>+{stat.additions}</span>
            <span className={styles.del}>−{stat.deletions}</span>
          </span>
        )}
        <ChevronDown size={18} className={cx(styles.chevron, open && styles.open)} aria-hidden />
      </button>
      {open && (
        <div id={panelId} className={styles.panel}>
          {fileHref && (
            <Link to={fileHref} className={styles.fileLink}>
              <ExternalLink size={14} aria-hidden />
              Open the file at this version
            </Link>
          )}
          {children}
        </div>
      )}
    </div>
  );
}
