/** Work item field reference names used across the module. */
export const FIELD = {
  id: 'System.Id',
  rev: 'System.Rev',
  title: 'System.Title',
  type: 'System.WorkItemType',
  state: 'System.State',
  reason: 'System.Reason',
  assignedTo: 'System.AssignedTo',
  tags: 'System.Tags',
  areaPath: 'System.AreaPath',
  iterationPath: 'System.IterationPath',
  changedDate: 'System.ChangedDate',
  createdDate: 'System.CreatedDate',
  createdBy: 'System.CreatedBy',
  changedBy: 'System.ChangedBy',
  parent: 'System.Parent',
  description: 'System.Description',
  commentCount: 'System.CommentCount',
  teamProject: 'System.TeamProject',
  priority: 'Microsoft.VSTS.Common.Priority',
  severity: 'Microsoft.VSTS.Common.Severity',
  acceptanceCriteria: 'Microsoft.VSTS.Common.AcceptanceCriteria',
  resolvedReason: 'Microsoft.VSTS.Common.ResolvedReason',
  storyPoints: 'Microsoft.VSTS.Scheduling.StoryPoints',
  effort: 'Microsoft.VSTS.Scheduling.Effort',
  size: 'Microsoft.VSTS.Scheduling.Size',
  remainingWork: 'Microsoft.VSTS.Scheduling.RemainingWork',
  reproSteps: 'Microsoft.VSTS.TCM.ReproSteps',
  systemInfo: 'Microsoft.VSTS.TCM.SystemInfo',
} as const;

/** Fields needed to render a list row. */
export const SUMMARY_FIELDS: string[] = [
  FIELD.id,
  FIELD.title,
  FIELD.type,
  FIELD.state,
  FIELD.assignedTo,
  FIELD.tags,
  FIELD.areaPath,
  FIELD.iterationPath,
  FIELD.changedDate,
  FIELD.createdDate,
  FIELD.parent,
  FIELD.priority,
  FIELD.storyPoints,
  FIELD.effort,
  FIELD.size,
  FIELD.remainingWork,
];

/** Effort fields in the order of preference when reading or writing "effort". */
export const EFFORT_FIELDS: string[] = [FIELD.storyPoints, FIELD.effort, FIELD.size];

/** Friendly names for field reference names shown in history and the all-fields view. */
export function fieldLabel(referenceName: string): string {
  const known: Record<string, string> = {
    [FIELD.assignedTo]: 'Assigned to',
    [FIELD.areaPath]: 'Area path',
    [FIELD.iterationPath]: 'Iteration path',
    [FIELD.changedDate]: 'Changed date',
    [FIELD.createdDate]: 'Created date',
    [FIELD.priority]: 'Priority',
    [FIELD.storyPoints]: 'Story points',
    [FIELD.remainingWork]: 'Remaining work',
    [FIELD.acceptanceCriteria]: 'Acceptance criteria',
    [FIELD.reproSteps]: 'Repro steps',
    [FIELD.systemInfo]: 'System info',
    [FIELD.commentCount]: 'Comment count',
    [FIELD.teamProject]: 'Team project',
    [FIELD.type]: 'Work item type',
  };
  if (known[referenceName]) return known[referenceName];
  const name = referenceName.split('.').pop() ?? referenceName;
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
}
