import type { Tone, WorkItemSummary } from '@pocket/shared';
import type { TypeCatalog } from './catalog';

export interface StateGroup {
  state: string;
  tone: Tone;
  items: WorkItemSummary[];
}

/** Buckets items by state, in board order (Proposed → In progress → Resolved → Completed → Removed). */
export function groupByState(
  items: readonly WorkItemSummary[],
  catalog: TypeCatalog,
): StateGroup[] {
  const groups = new Map<string, StateGroup>();
  for (const item of items) {
    const key = item.state.toLowerCase();
    const group = groups.get(key);
    if (group) group.items.push(item);
    else
      groups.set(key, {
        state: item.state,
        tone: catalog.tone(item.type, item.state),
        items: [item],
      });
  }
  return [...groups.values()].sort(
    (a, b) =>
      catalog.stateRank(a.state) - catalog.stateRank(b.state) || a.state.localeCompare(b.state),
  );
}

export interface SprintSummary {
  /** Items that count towards progress (removed items are left out). */
  total: number;
  done: number;
  /** Whole percent of items done. */
  percent: number;
  /** Hours of remaining work on unfinished items; undefined when nothing carries the field. */
  remainingHours?: number;
  /** Effort / story points; undefined when nothing carries the field. */
  points?: { done: number; total: number };
}

export function summarizeSprint(
  items: readonly WorkItemSummary[],
  catalog: TypeCatalog,
): SprintSummary {
  let total = 0;
  let done = 0;
  let remaining: number | undefined;
  let pointsTotal: number | undefined;
  let pointsDone = 0;

  for (const item of items) {
    if (catalog.isRemoved(item.type, item.state)) continue;
    const finished = catalog.isDone(item.type, item.state);
    total += 1;
    if (finished) done += 1;
    if (!finished && item.remainingWork !== undefined)
      remaining = (remaining ?? 0) + item.remainingWork;
    if (item.effort !== undefined) {
      pointsTotal = (pointsTotal ?? 0) + item.effort;
      if (finished) pointsDone += item.effort;
    }
  }

  return {
    total,
    done,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
    remainingHours: remaining,
    points: pointsTotal === undefined ? undefined : { done: pointsDone, total: pointsTotal },
  };
}

/** "5", "2.5" - hours and points without trailing zeros. */
export function formatAmount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
}

export interface SprintFilter {
  type?: string;
  /** Unique name of the person whose items to keep. */
  assignee?: string;
}

/** Narrows sprint items to one type and/or one person. */
export function filterSprintItems(
  items: readonly WorkItemSummary[],
  filter: SprintFilter,
): WorkItemSummary[] {
  const type = filter.type?.toLowerCase();
  const assignee = filter.assignee?.toLowerCase();
  return items.filter(
    (item) =>
      (!type || item.type.toLowerCase() === type) &&
      (!assignee || item.assignedTo?.uniqueName.toLowerCase() === assignee),
  );
}
