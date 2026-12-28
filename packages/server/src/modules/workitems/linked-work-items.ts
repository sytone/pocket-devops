import type { LinkedWorkItem, WorkItemSummary } from '@pocket/shared';

/** What other modules need from work items: a brief description of ids they hold links to. */
export interface WorkItemLookup {
  summaries(project: string, ids: number[]): Promise<WorkItemSummary[]>;
}

/** Resolves ids to {id, title, type, state}. Ids the user cannot read are kept without details. */
export async function describeWorkItems(
  lookup: WorkItemLookup,
  project: string,
  ids: number[],
): Promise<LinkedWorkItem[]> {
  if (ids.length === 0) return [];
  const found = new Map(
    (await lookup.summaries(project, ids)).map((item) => [item.id, item] as const),
  );
  return ids.map((id) => {
    const item = found.get(id);
    return item ? { id, title: item.title, type: item.type, state: item.state } : { id };
  });
}
