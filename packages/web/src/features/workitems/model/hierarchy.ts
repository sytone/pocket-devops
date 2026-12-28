import type { WorkItemRelation, WorkItemSummary } from '@pocket/shared';

export interface Hierarchy {
  parent?: WorkItemSummary;
  /** Children whose details came with the item. */
  children: WorkItemSummary[];
  /** All children, including any the server did not resolve. */
  childCount: number;
}

/** The parent and children of an item, taken from its relations. */
export function hierarchyOf(relations: readonly WorkItemRelation[]): Hierarchy {
  const parent = relations.find((relation) => relation.kind === 'parent')?.workItem;
  const childRelations = relations.filter((relation) => relation.kind === 'child');
  const children = childRelations.flatMap((relation) =>
    relation.workItem ? [relation.workItem] : [],
  );
  return { parent, children, childCount: childRelations.length };
}
