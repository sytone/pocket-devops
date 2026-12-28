import { X } from 'lucide-react';
import type { FileChange } from '@pocket/shared';
import { Badge, IconButton } from '@/ui';
import { changePresentation, fileLabel } from '../model/files';
import type { FileNeighbours } from '../model/files';
import styles from './DiffHeader.module.css';

interface DiffHeaderProps {
  path: string;
  change?: FileChange;
  position?: Pick<FileNeighbours, 'index' | 'total'>;
  onClose: () => void;
}

/** Top strip of the diff screen: close, the file being read and where it sits in the pull request. */
export function DiffHeader({ path, change, position, onClose }: DiffHeaderProps) {
  const { name, dir } = fileLabel(path);
  const presentation = change ? changePresentation(change.changeType) : undefined;
  const Icon = presentation?.icon;
  return (
    <div className={styles.bar}>
      <IconButton label="Close diff" onClick={onClose}>
        <X size={22} />
      </IconButton>
      <div className={styles.titles}>
        <h2 className={`${styles.name} truncate`} title={path}>
          {name}
        </h2>
        {dir && <p className={`${styles.dir} truncate`}>{dir}</p>}
      </div>
      <div className={styles.meta}>
        {presentation && Icon && (
          <Badge tone={presentation.tone} icon={<Icon aria-hidden />}>
            {presentation.label}
          </Badge>
        )}
        {position && (
          <span
            className={styles.position}
            aria-label={`File ${position.index + 1} of ${position.total}`}
          >
            {position.index + 1}/{position.total}
          </span>
        )}
      </div>
    </div>
  );
}
