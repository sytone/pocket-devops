import { ChevronRight, Folder, ListFilter, ListTree, Network } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { QueryTreeNode } from '@pocket/shared';
import { cx } from '@/lib/cx';
import { ListRow } from '@/ui';
import { queryKindLabel } from '../model/queries';
import styles from './QueryNodeRow.module.css';

const KIND_ICON = { flat: ListFilter, tree: ListTree, oneHop: Network } as const;

interface Props {
  node: QueryTreeNode;
  expanded?: boolean;
  depth?: number;
  onOpen: (node: QueryTreeNode) => void;
  onToggle: (node: QueryTreeNode) => void;
}

/** A saved query (tap to run) or a folder (tap to expand), indented by its depth. */
export function QueryNodeRow({ node, expanded = false, depth = 0, onOpen, onToggle }: Props) {
  const Icon = node.isFolder ? Folder : node.queryType ? KIND_ICON[node.queryType] : ListFilter;

  return (
    <div className={styles.wrap} style={{ '--depth': Math.min(depth, 4) } as CSSProperties}>
      <ListRow
        title={node.name}
        subtitle={node.isFolder ? undefined : queryKindLabel(node.queryType)}
        leading={
          <span className={cx(styles.icon, node.isFolder && styles.folder)}>
            <Icon size={18} aria-hidden />
          </span>
        }
        trailing={
          node.isFolder ? (
            <span
              role="img"
              aria-label={expanded ? 'Folder open' : 'Folder closed'}
              className={cx(styles.caret, expanded && styles.open)}
            >
              <ChevronRight size={18} aria-hidden />
            </span>
          ) : undefined
        }
        plain={node.isFolder}
        onClick={() => (node.isFolder ? onToggle(node) : onOpen(node))}
        wrap
      />
    </div>
  );
}
