import { useMemo, useState } from 'react';
import type { FileChange } from '@pocket/shared';
import { Group } from '@/ui';
import { buildFileTree, filterFiles, flattenTree } from '../model/files';
import { normalizePath } from '../model/paths';
import type { FileThreadCount } from '../model/threads';
import { FileRow, FolderRow } from './FileRow';

/** Trees with more files than this start collapsed so a big pull request is not a wall of rows. */
export const AUTO_EXPAND_LIMIT = 30;

interface ChangedFilesTreeProps {
  /** Files only; folder entries are ignored. */
  changes: readonly FileChange[];
  query: string;
  mode: 'tree' | 'flat';
  threads: ReadonlyMap<string, FileThreadCount>;
  onOpen: (path: string) => void;
}

/** The changed files, as a collapsible folder tree or a flat filtered list (searching always flattens). */
export function ChangedFilesTree({ changes, query, mode, threads, onOpen }: ChangedFilesTreeProps) {
  const files = useMemo(() => changes.filter((change) => !change.isFolder), [changes]);
  const searching = query.trim().length > 0;
  const flat = mode === 'flat' || searching;

  if (flat) {
    const matches = filterFiles(files, query);
    return (
      <Group>
        {matches.map((change) => (
          <FileRow
            key={change.path}
            change={change}
            showDirectory
            threads={threads.get(normalizePath(change.path))}
            onOpen={onOpen}
          />
        ))}
      </Group>
    );
  }
  return <TreeView files={files} threads={threads} onOpen={onOpen} />;
}

function TreeView({
  files,
  threads,
  onOpen,
}: Pick<ChangedFilesTreeProps, 'threads' | 'onOpen'> & { files: readonly FileChange[] }) {
  const tree = useMemo(() => buildFileTree(files), [files]);
  const expandedByDefault = files.length <= AUTO_EXPAND_LIMIT;
  // Only the folders the user flipped are stored; everything else follows the default.
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const isExpanded = (path: string) => expandedByDefault !== flipped.has(path);
  const toggle = (path: string) =>
    setFlipped((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const rows = flattenTree(tree, isExpanded);
  return (
    <Group>
      {rows.map(({ node, depth }) =>
        node.kind === 'folder' ? (
          <FolderRow
            key={`d:${node.path}`}
            folder={node}
            depth={depth}
            expanded={isExpanded(node.path)}
            onToggle={toggle}
          />
        ) : (
          <FileRow
            key={`f:${node.path}`}
            change={node.change}
            depth={depth + 1}
            threads={threads.get(normalizePath(node.path))}
            onOpen={onOpen}
          />
        ),
      )}
    </Group>
  );
}
