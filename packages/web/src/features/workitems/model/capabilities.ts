import type { WorkItemDetail } from '@pocket/shared';

/**
 * Which optional fields a work item shows and which of them can be edited.
 *
 * Process templates differ, so a field is shown whenever the item carries a value; for a few
 * well-known types an empty field is shown too so it can be filled in. The server writes the
 * effort to whichever of Story points / Effort / Size the item already carries and falls back to
 * Story points, so an empty effort is only editable on types that use Story points.
 */
const lower = (type: string) => type.trim().toLowerCase();

const REMAINING_WORK_TYPES = new Set(['task']);
const ACCEPTANCE_TYPES = new Set(['product backlog item', 'user story']);
const REPRO_TYPES = new Set(['bug']);
const SEVERITY_TYPES = new Set(['bug']);
const STORY_POINT_TYPES = new Set(['user story']);
const EFFORT_TYPES = new Set([
  'product backlog item',
  'user story',
  'bug',
  'feature',
  'epic',
  'requirement',
]);

export interface FieldSupport {
  /** The row is visible. */
  show: boolean;
  /** The row can be changed from the app. */
  edit: boolean;
}

const support = (show: boolean, edit = show): FieldSupport => ({ show, edit: show && edit });

export function effortSupport(item: Pick<WorkItemDetail, 'type' | 'effort'>): FieldSupport {
  const present = item.effort !== undefined;
  return support(
    present || EFFORT_TYPES.has(lower(item.type)),
    present || STORY_POINT_TYPES.has(lower(item.type)),
  );
}

export function remainingWorkSupport(
  item: Pick<WorkItemDetail, 'type' | 'remainingWork'>,
): FieldSupport {
  return support(item.remainingWork !== undefined || REMAINING_WORK_TYPES.has(lower(item.type)));
}

export function acceptanceSupport(
  item: Pick<WorkItemDetail, 'type' | 'acceptanceCriteria'>,
): FieldSupport {
  return support(Boolean(item.acceptanceCriteria) || ACCEPTANCE_TYPES.has(lower(item.type)));
}

export function reproSupport(item: Pick<WorkItemDetail, 'type' | 'reproSteps'>): FieldSupport {
  return support(Boolean(item.reproSteps) || REPRO_TYPES.has(lower(item.type)));
}

export function severitySupport(item: Pick<WorkItemDetail, 'type' | 'severity'>): FieldSupport {
  return support(Boolean(item.severity) || SEVERITY_TYPES.has(lower(item.type)));
}

/** Completed work has no write path in the API, so it is display only. */
export function completedWork(item: Pick<WorkItemDetail, 'fields'>): string | undefined {
  return item.fields['Microsoft.VSTS.Scheduling.CompletedWork'];
}

/** The label for the effort field, following the process template's wording. */
export function effortLabel(type: string): string {
  const name = lower(type);
  if (name === 'user story') return 'Story points';
  if (name === 'requirement') return 'Size';
  return 'Effort';
}
