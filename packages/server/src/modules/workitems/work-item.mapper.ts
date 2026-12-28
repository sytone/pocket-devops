import type { WorkItemDetail, WorkItemSummary } from '@pocket/shared';
import { EFFORT_FIELDS, FIELD } from './fields';
import { asIdentity, asNumber, asString, parseTags, stringifyField } from './mapping/field-readers';
import { mapRelation } from './mapping/relations';
import type { RawWorkItem } from './raw-types';

export function mapSummary(raw: RawWorkItem): WorkItemSummary {
  const f = raw.fields;
  return {
    id: raw.id,
    title: asString(f[FIELD.title]) ?? `(untitled #${raw.id})`,
    type: asString(f[FIELD.type]) ?? 'Work item',
    state: asString(f[FIELD.state]) ?? '',
    assignedTo: asIdentity(f[FIELD.assignedTo]),
    priority: asNumber(f[FIELD.priority]),
    tags: parseTags(f[FIELD.tags]),
    areaPath: asString(f[FIELD.areaPath]) ?? '',
    iterationPath: asString(f[FIELD.iterationPath]) ?? '',
    changedDate: asString(f[FIELD.changedDate]) ?? '',
    createdDate: asString(f[FIELD.createdDate]),
    parentId: asNumber(f[FIELD.parent]),
    effort: EFFORT_FIELDS.map((name) => asNumber(f[name])).find((v) => v !== undefined),
    remainingWork: asNumber(f[FIELD.remainingWork]),
  };
}

/** Fields the detail view shows in their own place; everything else is listed generically. */
const DEDICATED_FIELDS = new Set<string>([
  FIELD.id,
  FIELD.rev,
  FIELD.title,
  FIELD.type,
  FIELD.state,
  FIELD.reason,
  FIELD.assignedTo,
  FIELD.tags,
  FIELD.areaPath,
  FIELD.iterationPath,
  FIELD.changedDate,
  FIELD.createdDate,
  FIELD.createdBy,
  FIELD.changedBy,
  FIELD.parent,
  FIELD.description,
  FIELD.commentCount,
  FIELD.priority,
  FIELD.severity,
  FIELD.acceptanceCriteria,
  FIELD.resolvedReason,
  FIELD.reproSteps,
  FIELD.systemInfo,
  FIELD.storyPoints,
  FIELD.effort,
  FIELD.size,
  FIELD.remainingWork,
  'System.Watermark',
  'System.AuthorizedAs',
  'System.AuthorizedDate',
  'System.RevisedDate',
  'System.PersonId',
  'System.NodeName',
  'System.IsDeleted',
]);

export function mapDetail(
  raw: RawWorkItem,
  related: ReadonlyMap<number, WorkItemSummary>,
  webUrl: string,
): WorkItemDetail {
  const f = raw.fields;
  const extra: Record<string, string> = {};
  for (const [name, value] of Object.entries(f)) {
    if (DEDICATED_FIELDS.has(name) || value === null || value === undefined || value === '')
      continue;
    extra[name] = stringifyField(value);
  }

  return {
    ...mapSummary(raw),
    rev: raw.rev,
    reason: asString(f[FIELD.reason]),
    createdBy: asIdentity(f[FIELD.createdBy]),
    changedBy: asIdentity(f[FIELD.changedBy]),
    description: asString(f[FIELD.description]),
    acceptanceCriteria: asString(f[FIELD.acceptanceCriteria]),
    reproSteps: asString(f[FIELD.reproSteps]),
    systemInfo: asString(f[FIELD.systemInfo]),
    severity: asString(f[FIELD.severity]),
    resolvedReason: asString(f[FIELD.resolvedReason]),
    commentCount: asNumber(f[FIELD.commentCount]) ?? 0,
    relations: (raw.relations ?? []).map((relation) => mapRelation(relation, related)),
    fields: extra,
    webUrl,
  };
}
