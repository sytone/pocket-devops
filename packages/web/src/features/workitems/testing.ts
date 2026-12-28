import type {
  IdentityRef,
  WorkItemDetail,
  WorkItemRelation,
  WorkItemStateInfo,
  WorkItemSummary,
  WorkItemTypeInfo,
} from '@pocket/shared';

/** Builders for tests. Every field has a sensible default so a test only states what it cares about. */
export const person = (name = 'Ada Lovelace', uniqueName = 'ada@contoso.com'): IdentityRef => ({
  id: `id-${uniqueName}`,
  displayName: name,
  uniqueName,
});

export const summary = (overrides: Partial<WorkItemSummary> = {}): WorkItemSummary => ({
  id: 101,
  title: 'Fix the checkout export',
  type: 'Bug',
  state: 'Active',
  tags: [],
  areaPath: 'FabrikamWeb',
  iterationPath: 'FabrikamWeb\\FY27',
  changedDate: '2026-01-10T10:00:00Z',
  ...overrides,
});

export const detail = (overrides: Partial<WorkItemDetail> = {}): WorkItemDetail => ({
  ...summary(),
  rev: 3,
  commentCount: 0,
  relations: [],
  fields: {},
  webUrl: 'https://dev.azure.com/contoso/FabrikamWeb/_workitems/edit/101',
  ...overrides,
});

export const relation = (overrides: Partial<WorkItemRelation> = {}): WorkItemRelation => ({
  kind: 'related',
  label: 'Related',
  rel: 'System.LinkTypes.Related',
  url: 'https://dev.azure.com/contoso/_apis/wit/workItems/7',
  ...overrides,
});

export const state = (name: string, category: string, color = '888888'): WorkItemStateInfo => ({
  name,
  category,
  color,
});

export const typeInfo = (
  name: string,
  states: WorkItemStateInfo[],
  overrides: Partial<WorkItemTypeInfo> = {},
): WorkItemTypeInfo => ({
  name,
  color: '009ccc',
  states,
  ...overrides,
});

export const BUG_TYPE = typeInfo('Bug', [
  state('New', 'Proposed'),
  state('Active', 'InProgress'),
  state('Resolved', 'Resolved'),
  state('Closed', 'Completed'),
]);
export const TASK_TYPE = typeInfo('Task', [
  state('To Do', 'Proposed'),
  state('Doing', 'InProgress'),
  state('Done', 'Completed'),
]);
