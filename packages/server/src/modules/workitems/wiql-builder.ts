import type { WorkItemListParams } from '@pocket/shared';
import { FIELD } from './fields';

/** Doubles single quotes so a value can sit safely inside a WIQL string literal. */
export const wiqlString = (value: string): string => `'${value.replace(/'/g, "''")}'`;

const wiqlList = (values: string[]): string => values.map(wiqlString).join(', ');

const SORT_CLAUSES: Record<WorkItemListParams['sort'], string> = {
  changed: `[${FIELD.changedDate}] DESC`,
  created: `[${FIELD.createdDate}] DESC`,
  priority: `[${FIELD.priority}] ASC, [${FIELD.changedDate}] DESC`,
  id: `[${FIELD.id}] DESC`,
};

/** Fallback when the process template exposes no state categories. */
const DEFAULT_CLOSED_STATES = ['Closed', 'Done', 'Completed', 'Removed', 'Resolved'];

export interface WiqlContext {
  /** State names in the Completed/Removed categories across work item types. */
  closedStates: string[];
}

function scopeClause(scope: WorkItemListParams['scope']): string | undefined {
  switch (scope) {
    case 'assignedToMe':
      return `[${FIELD.assignedTo}] = @Me`;
    case 'createdByMe':
      return `[${FIELD.createdBy}] = @Me`;
    case 'following':
      return `[${FIELD.id}] IN (@Follows)`;
    case 'mentioned':
      return `[${FIELD.id}] IN (@RecentMentions)`;
    case 'recent':
      return `[${FIELD.id}] IN (@MyRecentActivity)`;
    case 'all':
      return undefined;
  }
}

function textClause(q: string): string {
  const id = /^#?(\d{1,9})$/.exec(q)?.[1];
  const title = `[${FIELD.title}] CONTAINS ${wiqlString(q.replace(/^#/, ''))}`;
  return id ? `([${FIELD.id}] = ${Number(id)} OR ${title})` : title;
}

function assigneeClause(assignedTo: string): string {
  return assignedTo === 'unassigned'
    ? `[${FIELD.assignedTo}] = ''`
    : `[${FIELD.assignedTo}] = ${wiqlString(assignedTo)}`;
}

/** Builds the WIQL for the work item list screens. Pure, so it is easy to test. */
export function buildWorkItemWiql(params: WorkItemListParams, context: WiqlContext): string {
  const closed = context.closedStates.length ? context.closedStates : DEFAULT_CLOSED_STATES;
  const conditions: string[] = [`[${FIELD.teamProject}] = @project`];

  const scope = scopeClause(params.scope);
  if (scope) conditions.push(scope);

  if (params.states?.length) conditions.push(`[${FIELD.state}] IN (${wiqlList(params.states)})`);
  else if (params.stateFilter === 'open')
    conditions.push(`[${FIELD.state}] NOT IN (${wiqlList(closed)})`);
  else if (params.stateFilter === 'closed')
    conditions.push(`[${FIELD.state}] IN (${wiqlList(closed)})`);

  if (params.types?.length) conditions.push(`[${FIELD.type}] IN (${wiqlList(params.types)})`);
  if (params.assignedTo) conditions.push(assigneeClause(params.assignedTo));
  if (params.areaPath) conditions.push(`[${FIELD.areaPath}] UNDER ${wiqlString(params.areaPath)}`);
  if (params.iterationPath)
    conditions.push(`[${FIELD.iterationPath}] UNDER ${wiqlString(params.iterationPath)}`);
  if (params.tag) conditions.push(`[${FIELD.tags}] CONTAINS ${wiqlString(params.tag)}`);
  if (params.q) conditions.push(textClause(params.q));

  return [
    `SELECT [${FIELD.id}] FROM WorkItems`,
    `WHERE ${conditions.join(' AND ')}`,
    `ORDER BY ${SORT_CLAUSES[params.sort]}`,
  ].join(' ');
}
