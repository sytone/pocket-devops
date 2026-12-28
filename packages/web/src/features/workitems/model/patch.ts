import type { IdentityRef, UpdateWorkItemInput, WorkItemDetail } from '@pocket/shared';

/** Every field the app can edit, in the shape the editors work with. */
export interface WorkItemDraft {
  title: string;
  state: string;
  /** Unique name (email) or null for unassigned. */
  assignedTo: string | null;
  priority: number;
  tags: string[];
  /** HTML. */
  description: string;
  acceptanceCriteria: string;
  reproSteps: string;
  areaPath: string;
  iterationPath: string;
  effort: number;
  remainingWork: number;
  severity: string;
}

const same = (a: string | undefined, b: string | undefined) =>
  (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** Trims, drops blanks and removes case-insensitive duplicates while keeping the first spelling. */
export function cleanTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  return result;
}

/** Tag order is not meaningful to Azure DevOps, so re-ordering alone is not a change. */
export function sameTags(a: readonly string[], b: readonly string[]): boolean {
  const left = cleanTags(a)
    .map((tag) => tag.toLowerCase())
    .sort();
  const right = cleanTags(b)
    .map((tag) => tag.toLowerCase())
    .sort();
  return left.length === right.length && left.every((tag, index) => tag === right[index]);
}

/**
 * Turns an edit into the smallest update the server needs: only fields whose value really changed
 * are included. Returns undefined when nothing changed, so callers can skip the request.
 */
export function buildUpdate(
  current: WorkItemDetail,
  draft: Partial<WorkItemDraft>,
): UpdateWorkItemInput | undefined {
  const update: UpdateWorkItemInput = {};

  if (draft.title !== undefined && draft.title.trim() !== current.title)
    update.title = draft.title.trim();
  if (draft.state !== undefined && draft.state !== current.state) update.state = draft.state;
  if (draft.assignedTo !== undefined) {
    const before = current.assignedTo?.uniqueName ?? null;
    const changed =
      draft.assignedTo === null
        ? before !== null
        : before === null || !same(before, draft.assignedTo);
    if (changed) update.assignedTo = draft.assignedTo === null ? null : draft.assignedTo.trim();
  }
  if (draft.priority !== undefined && draft.priority !== current.priority)
    update.priority = draft.priority;
  if (draft.tags !== undefined && !sameTags(draft.tags, current.tags))
    update.tags = cleanTags(draft.tags);

  if (draft.description !== undefined && draft.description !== (current.description ?? ''))
    update.description = draft.description;
  if (
    draft.acceptanceCriteria !== undefined &&
    draft.acceptanceCriteria !== (current.acceptanceCriteria ?? '')
  ) {
    update.acceptanceCriteria = draft.acceptanceCriteria;
  }
  if (draft.reproSteps !== undefined && draft.reproSteps !== (current.reproSteps ?? ''))
    update.reproSteps = draft.reproSteps;

  if (draft.areaPath !== undefined && !same(draft.areaPath, current.areaPath))
    update.areaPath = draft.areaPath.trim();
  if (draft.iterationPath !== undefined && !same(draft.iterationPath, current.iterationPath)) {
    update.iterationPath = draft.iterationPath.trim();
  }
  if (draft.effort !== undefined && draft.effort !== current.effort) update.effort = draft.effort;
  if (draft.remainingWork !== undefined && draft.remainingWork !== current.remainingWork) {
    update.remainingWork = draft.remainingWork;
  }
  if (draft.severity !== undefined && draft.severity !== (current.severity ?? ''))
    update.severity = draft.severity;

  return Object.keys(update).length > 0 ? update : undefined;
}

/**
 * The work item as it will look once `update` is saved, so the screen can respond instantly.
 * `assignee` supplies the identity for an assignment (the update only carries the unique name).
 */
export function applyUpdate(
  item: WorkItemDetail,
  update: UpdateWorkItemInput,
  assignee?: IdentityRef,
): WorkItemDetail {
  const { assignedTo, ...rest } = update;
  const next: WorkItemDetail = { ...item, ...rest };
  if (assignedTo === null) delete next.assignedTo;
  else if (assignedTo !== undefined) {
    next.assignedTo =
      assignee ?? (same(item.assignedTo?.uniqueName, assignedTo) ? item.assignedTo : undefined);
    if (!next.assignedTo)
      next.assignedTo = { id: assignedTo, displayName: assignedTo, uniqueName: assignedTo };
  }
  return next;
}
