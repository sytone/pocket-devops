import { File, FileMinus, FilePen, FilePlus, FileSymlink, type LucideIcon } from 'lucide-react';
import type { ChangeType, FileChange, Tone } from '@pocket/shared';
import { baseName, dirName } from '@/lib/format';
import { displayPath } from './paths';

export interface ChangePresentation {
  label: string;
  tone: Tone;
  icon: LucideIcon;
}

const CHANGES: Record<ChangeType, ChangePresentation> = {
  add: { label: 'Added', tone: 'success', icon: FilePlus },
  edit: { label: 'Modified', tone: 'info', icon: FilePen },
  delete: { label: 'Deleted', tone: 'danger', icon: FileMinus },
  rename: { label: 'Renamed', tone: 'warning', icon: FileSymlink },
  other: { label: 'Changed', tone: 'neutral', icon: File },
};

export const changePresentation = (type: ChangeType): ChangePresentation => CHANGES[type];

export interface FolderNode {
  kind: 'folder';
  /** Full path, unique per folder; used as the collapse key. */
  path: string;
  /** Display name; a chain of single-child folders is shown as "a/b/c". */
  name: string;
  children: TreeNode[];
  fileCount: number;
}

export interface FileNode {
  kind: 'file';
  path: string;
  name: string;
  change: FileChange;
}

export type TreeNode = FolderNode | FileNode;

const compare = (a: string, b: string): number =>
  a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });

const sortNodes = (nodes: TreeNode[]): void => {
  nodes.sort((a, b) =>
    a.kind === b.kind ? compare(a.name, b.name) : a.kind === 'folder' ? -1 : 1,
  );
  for (const node of nodes) if (node.kind === 'folder') sortNodes(node.children);
};

const countFiles = (node: FolderNode): number => {
  node.fileCount = node.children.reduce(
    (sum, child) => sum + (child.kind === 'file' ? 1 : countFiles(child)),
    0,
  );
  return node.fileCount;
};

/** Merge folders that only contain one folder, like the web UI does: "src" > "app" > "x" becomes "src/app". */
function compact(node: FolderNode): FolderNode {
  let current = node;
  while (current.children.length === 1 && current.children[0]?.kind === 'folder') {
    const only = current.children[0];
    current = { ...only, name: `${current.name}/${only.name}` };
  }
  return {
    ...current,
    children: current.children.map((child) => (child.kind === 'folder' ? compact(child) : child)),
  };
}

/** Files only (folder entries carry no diff), as a compacted, sorted tree. */
export function buildFileTree(changes: readonly FileChange[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const folders = new Map<string, FolderNode>();

  for (const change of changes) {
    if (change.isFolder) continue;
    const segments = displayPath(change.path).split('/').filter(Boolean);
    const name = segments.pop();
    if (!name) continue;

    let siblings = roots;
    let prefix = '';
    for (const segment of segments) {
      prefix = `${prefix}/${segment}`;
      let folder = folders.get(prefix);
      if (!folder) {
        folder = { kind: 'folder', path: prefix, name: segment, children: [], fileCount: 0 };
        folders.set(prefix, folder);
        siblings.push(folder);
      }
      siblings = folder.children;
    }
    siblings.push({ kind: 'file', path: change.path, name, change });
  }

  sortNodes(roots);
  const result = roots.map((node) => (node.kind === 'folder' ? compact(node) : node));
  for (const node of result) if (node.kind === 'folder') countFiles(node);
  return result;
}

export interface TreeRow {
  node: TreeNode;
  depth: number;
}

/** The visible rows of a tree, skipping the contents of collapsed folders. */
export function flattenTree(
  nodes: readonly TreeNode[],
  isExpanded: (folderPath: string) => boolean,
  depth = 0,
): TreeRow[] {
  const rows: TreeRow[] = [];
  for (const node of nodes) {
    rows.push({ node, depth });
    if (node.kind === 'folder' && isExpanded(node.path))
      rows.push(...flattenTree(node.children, isExpanded, depth + 1));
  }
  return rows;
}

/** Every file in the order the tree shows them; this is the order of previous/next in the diff screen. */
export function orderedFiles(changes: readonly FileChange[]): FileChange[] {
  const out: FileChange[] = [];
  const walk = (nodes: readonly TreeNode[]): void => {
    for (const node of nodes) {
      if (node.kind === 'file') out.push(node.change);
      else walk(node.children);
    }
  };
  walk(buildFileTree(changes));
  return out;
}

/** Match on any part of the path (and the old path for renames); empty queries match everything. */
export function filterFiles(files: readonly FileChange[], query: string): FileChange[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...files];
  return files.filter(
    (file) =>
      file.path.toLowerCase().includes(needle) || file.originalPath?.toLowerCase().includes(needle),
  );
}

export interface FileNeighbours {
  index: number;
  total: number;
  previous?: FileChange;
  next?: FileChange;
}

export function neighbours(files: readonly FileChange[], path: string): FileNeighbours | undefined {
  const key = path.toLowerCase();
  const index = files.findIndex((file) => file.path.toLowerCase() === key);
  if (index < 0) return undefined;
  return { index, total: files.length, previous: files[index - 1], next: files[index + 1] };
}

export interface ChangeCounts {
  added: number;
  modified: number;
  deleted: number;
  renamed: number;
  total: number;
}

export function countChanges(changes: readonly FileChange[]): ChangeCounts {
  const counts: ChangeCounts = { added: 0, modified: 0, deleted: 0, renamed: 0, total: 0 };
  for (const change of changes) {
    if (change.isFolder) continue;
    counts.total++;
    if (change.changeType === 'add') counts.added++;
    else if (change.changeType === 'delete') counts.deleted++;
    else if (change.changeType === 'rename') counts.renamed++;
    else counts.modified++;
  }
  return counts;
}

export interface FileLabel {
  name: string;
  dir: string;
}

export const fileLabel = (path: string): FileLabel => ({
  name: baseName(path),
  dir: displayPath(dirName(path)),
});
