import type { ClassificationNode } from '@pocket/shared';

export interface TreeRow {
  node: ClassificationNode;
  depth: number;
  expandable: boolean;
  expanded: boolean;
  /** Only set while filtering, when rows are a flat list and need their location spelled out. */
  location?: string;
}

const norm = (value: string) => value.trim().toLowerCase();

/** The last segment of a classification path ("A\B\C" -> "C"). */
export const leafName = (path: string): string => path.split('\\').pop() ?? path;

/** The path without the project root, which every node shares ("FabrikamWeb\FY27\S1" -> "FY27\S1"). */
export function shortPath(path: string): string {
  const parts = path.split('\\');
  return parts.length > 1 ? parts.slice(1).join('\\') : path;
}

/** Every ancestor path of `path`, excluding itself, so a picker can open straight to the selection. */
export function ancestorPaths(path: string): string[] {
  const parts = path.split('\\');
  return parts.slice(0, -1).map((_, index) => parts.slice(0, index + 1).join('\\'));
}

/** All paths in the tree, for validating a selection. */
export function allPaths(root: ClassificationNode | undefined): string[] {
  if (!root) return [];
  return [root.path, ...root.children.flatMap(allPaths)];
}

/** The tree as visible rows: honouring open folders, or a flat list of matches while filtering. */
export function flattenTree(
  root: ClassificationNode | undefined,
  expanded: ReadonlySet<string>,
  filter = '',
): TreeRow[] {
  if (!root) return [];
  const query = norm(filter);
  const rows: TreeRow[] = [];

  if (query) {
    const visit = (node: ClassificationNode) => {
      if (norm(node.name).includes(query) || norm(node.path).includes(query)) {
        rows.push({
          node,
          depth: 0,
          expandable: false,
          expanded: false,
          location: shortPath(node.path),
        });
      }
      node.children.forEach(visit);
    };
    visit(root);
    return rows;
  }

  const visit = (node: ClassificationNode, depth: number) => {
    const expandable = node.children.length > 0;
    const open = expandable && expanded.has(node.path);
    rows.push({ node, depth, expandable, expanded: open });
    if (open) node.children.forEach((child) => visit(child, depth + 1));
  };
  visit(root, 0);
  return rows;
}
