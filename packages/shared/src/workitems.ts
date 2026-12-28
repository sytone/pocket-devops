import type { IdentityRef, Page } from './common';

export interface WorkItemStateInfo {
  name: string;
  /** Hex without '#', e.g. "007acc". */
  color: string;
  category: string;
}

export interface WorkItemTypeInfo {
  name: string;
  color: string;
  /** ADO icon id such as "icon_insect"; the client maps it to a glyph. */
  icon?: string;
  description?: string;
  states: WorkItemStateInfo[];
  isDisabled?: boolean;
}

/** A work item referenced from a pull request or build; details are absent if unreadable. */
export interface LinkedWorkItem {
  id: number;
  title?: string;
  type?: string;
  state?: string;
}

export interface WorkItemSummary {
  id: number;
  title: string;
  type: string;
  state: string;
  assignedTo?: IdentityRef;
  priority?: number;
  tags: string[];
  areaPath: string;
  iterationPath: string;
  changedDate: string;
  createdDate?: string;
  parentId?: number;
  /** Story points / effort / size, whichever the process template uses. */
  effort?: number;
  remainingWork?: number;
  /** Nesting level for tree queries. */
  indent?: number;
}

export type WorkItemRelationKind =
  | 'parent'
  | 'child'
  | 'related'
  | 'predecessor'
  | 'successor'
  | 'duplicate'
  | 'duplicateOf'
  | 'tests'
  | 'testedBy'
  | 'affects'
  | 'affectedBy'
  | 'pullRequest'
  | 'commit'
  | 'branch'
  | 'build'
  | 'hyperlink'
  | 'attachment'
  | 'other';

export type ArtifactRef =
  | { type: 'pullRequest'; repoId: string; pullRequestId: number }
  | { type: 'commit'; repoId: string; commitId: string }
  | { type: 'branch'; repoId: string; branch: string }
  | { type: 'build'; buildId: number }
  | { type: 'other'; uri: string };

export interface WorkItemRelation {
  kind: WorkItemRelationKind;
  /** Human label, e.g. "Parent" or "Pull Request". */
  label: string;
  /** Raw ADO relation name, e.g. "System.LinkTypes.Hierarchy-Reverse". */
  rel: string;
  url: string;
  comment?: string;
  /** Resolved work item for work item links. */
  workItem?: WorkItemSummary;
  /** Parsed artifact link (PR, commit, build…). */
  artifact?: ArtifactRef;
  /** Attachment / hyperlink display name. */
  name?: string;
  /** Attachment size in bytes. */
  sizeBytes?: number;
}

export interface WorkItemDetail extends WorkItemSummary {
  rev: number;
  reason?: string;
  createdBy?: IdentityRef;
  changedBy?: IdentityRef;
  /** Sanitised on the client. HTML as stored in ADO. */
  description?: string;
  acceptanceCriteria?: string;
  reproSteps?: string;
  systemInfo?: string;
  severity?: string;
  resolvedReason?: string;
  commentCount: number;
  relations: WorkItemRelation[];
  /** Every remaining field, keyed by reference name, for the "all fields" view. */
  fields: Record<string, string>;
  webUrl: string;
}

export interface WorkItemComment {
  id: number;
  /** HTML. */
  text: string;
  createdBy: IdentityRef;
  createdDate: string;
  modifiedDate?: string;
  isEdited: boolean;
}

export interface WorkItemFieldChange {
  field: string;
  label: string;
  oldValue?: string;
  newValue?: string;
}

export interface WorkItemUpdate {
  rev: number;
  revisedBy: IdentityRef;
  revisedDate: string;
  changes: WorkItemFieldChange[];
  relationsAdded: string[];
  relationsRemoved: string[];
}

export interface QueryTreeNode {
  id: string;
  name: string;
  path: string;
  isFolder: boolean;
  isPublic: boolean;
  hasChildren: boolean;
  queryType?: 'flat' | 'tree' | 'oneHop';
  children?: QueryTreeNode[];
}

export interface WorkItemQueryResult {
  queryName?: string;
  queryType: 'flat' | 'tree' | 'oneHop';
  page: Page<WorkItemSummary>;
}

export interface TeamIteration {
  id: string;
  name: string;
  path: string;
  startDate?: string;
  finishDate?: string;
  timeFrame: 'past' | 'current' | 'future';
}

export interface BacklogLevel {
  id: string;
  name: string;
  rank: number;
  isHidden: boolean;
  workItemTypes: string[];
}

export interface ClassificationNode {
  id: number;
  name: string;
  /** Path without the project prefix as ADO expects it on work items, e.g. "Project\\Team". */
  path: string;
  children: ClassificationNode[];
}

export interface TagInfo {
  name: string;
}
