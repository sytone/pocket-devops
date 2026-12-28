import { Fragment, useState } from 'react';
import type { QueryTreeNode } from '@pocket/shared';
import { ErrorState, ListSkeleton } from '@/ui';
import { useQueryNodes } from '../api';
import { filterQueryNodes } from '../model/queries';
import { QueryNodeRow } from './QueryNodeRow';
import styles from './QueryNodes.module.css';

const CHUNK = 40;

interface Props {
  nodes: readonly QueryTreeNode[];
  filter: string;
  depth?: number;
  onOpen: (node: QueryTreeNode) => void;
}

/** One level of the query tree. Folders load their contents the first time they are opened. */
export function QueryNodes({ nodes, filter, depth = 0, onOpen }: Props) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [visible, setVisible] = useState(CHUNK);

  const matches = filterQueryNodes(nodes, filter, (node) => open.has(node.id));
  const shown = matches.slice(0, visible);
  const toggle = (node: QueryTreeNode) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(node.id)) next.add(node.id);
      return next;
    });

  const rows = shown.map((node) => (
    <Fragment key={node.id}>
      <QueryNodeRow
        node={node}
        depth={depth}
        expanded={open.has(node.id)}
        onOpen={onOpen}
        onToggle={toggle}
      />
      {node.isFolder && open.has(node.id) && (
        <FolderContents folder={node} filter={filter} depth={depth + 1} onOpen={onOpen} />
      )}
    </Fragment>
  ));

  const left = matches.length - shown.length;
  return (
    <>
      {rows}
      {left > 0 && (
        <button
          type="button"
          className={styles.more}
          onClick={() => setVisible((count) => count + CHUNK)}
        >
          Show {Math.min(CHUNK, left)} more
          <span className={styles.left}>{left} left</span>
        </button>
      )}
    </>
  );
}

function FolderContents({
  folder,
  filter,
  depth,
  onOpen,
}: {
  folder: QueryTreeNode;
  filter: string;
  depth: number;
  onOpen: Props['onOpen'];
}) {
  const children = useQueryNodes(folder.id);
  if (children.isPending) return <ListSkeleton rows={2} />;
  if (children.isError)
    return (
      <ErrorState
        error={children.error}
        onRetry={() => void children.refetch()}
        title="Could not open the folder"
      />
    );
  if (children.data.length === 0) return <p className={styles.empty}>This folder is empty.</p>;
  return <QueryNodes nodes={children.data} filter={filter} depth={depth} onOpen={onOpen} />;
}
