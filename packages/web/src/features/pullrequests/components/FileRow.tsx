import { ChevronRight, Folder, FolderOpen, MessageSquare } from 'lucide-react';
import type { FileChange } from '@pocket/shared';
import { cx } from '@/lib/cx';
import { pluralize } from '@/lib/format';
import { changePresentation, fileLabel, type FolderNode } from '../model/files';
import type { FileThreadCount } from '../model/threads';
import { displayPath } from '../model/paths';
import tone from './tone.module.css';
import styles from './FileRow.module.css';

interface FileRowProps {
  change: FileChange;
  /** Show the folder under the name (flat lists); trees show only the name. */
  showDirectory?: boolean;
  depth?: number;
  threads?: FileThreadCount;
  selected?: boolean;
  onOpen: (path: string) => void;
}

/** One changed file: change icon, name (folder underneath in flat mode) and a badge when it has conversations. */
export function FileRow({
  change,
  showDirectory,
  depth = 0,
  threads,
  selected,
  onOpen,
}: FileRowProps) {
  const presentation = changePresentation(change.changeType);
  const Icon = presentation.icon;
  const { name, dir } = fileLabel(change.path);
  const renamedFrom =
    change.changeType === 'rename' && change.originalPath
      ? displayPath(change.originalPath)
      : undefined;

  return (
    <button
      type="button"
      className={cx(styles.row, selected && styles.selected)}
      style={{ paddingLeft: `calc(var(--s-3) + ${depth} * var(--s-4))` }}
      onClick={() => onOpen(change.path)}
      aria-label={`${name}, ${presentation.label.toLowerCase()}`}
    >
      <span className={cx(styles.icon, tone[presentation.tone])} title={presentation.label}>
        <Icon size={18} aria-hidden />
      </span>
      <span className={styles.text}>
        <span className={cx(styles.name, 'truncate')}>{name}</span>
        {showDirectory && dir && <span className={cx(styles.sub, 'truncate')}>{dir}</span>}
        {renamedFrom && <span className={cx(styles.sub, 'truncate')}>from {renamedFrom}</span>}
      </span>
      {threads && threads.total > 0 && (
        <span
          className={cx(styles.threads, threads.active > 0 && styles.threadsActive)}
          title={`${pluralize(threads.total, 'comment thread')}, ${threads.active} active`}
        >
          <MessageSquare size={13} aria-hidden />
          {threads.total}
          <span className="sr-only"> {pluralize(threads.total, 'comment thread')}</span>
        </span>
      )}
      <ChevronRight size={16} className={styles.chevron} aria-hidden />
    </button>
  );
}

interface FolderRowProps {
  folder: FolderNode;
  depth: number;
  expanded: boolean;
  onToggle: (path: string) => void;
}

/** A collapsible folder header in the changed-files tree. */
export function FolderRow({ folder, depth, expanded, onToggle }: FolderRowProps) {
  const Icon = expanded ? FolderOpen : Folder;
  return (
    <button
      type="button"
      className={cx(styles.row, styles.folder)}
      style={{ paddingLeft: `calc(var(--s-3) + ${depth} * var(--s-4))` }}
      aria-expanded={expanded}
      onClick={() => onToggle(folder.path)}
    >
      <ChevronRight
        size={16}
        className={cx(styles.disclosure, expanded && styles.open)}
        aria-hidden
      />
      <Icon size={18} className={styles.folderIcon} aria-hidden />
      <span className={cx(styles.name, 'truncate')}>{folder.name}</span>
      <span className={styles.count}>{folder.fileCount}</span>
    </button>
  );
}
