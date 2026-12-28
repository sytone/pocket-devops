import type { QueryTreeNode } from '@pocket/shared';

/**
 * Narrows one level of the query tree by name. A folder stays while filtering when it matches or is
 * open, because its contents are only known once opened.
 */
export function filterQueryNodes(
  nodes: readonly QueryTreeNode[],
  text: string,
  isOpen: (node: QueryTreeNode) => boolean = () => false,
): QueryTreeNode[] {
  const needle = text.trim().toLowerCase();
  if (!needle) return [...nodes];
  return nodes.filter(
    (node) => node.name.toLowerCase().includes(needle) || (node.isFolder && isOpen(node)),
  );
}

const KIND_LABELS = { flat: 'List', tree: 'Tree', oneHop: 'Direct links' } as const;

export const queryKindLabel = (kind: QueryTreeNode['queryType']): string | undefined =>
  kind ? KIND_LABELS[kind] : undefined;
