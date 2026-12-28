import type { RawIdentity } from '../../core/mapping';

export interface RawWorkItem {
  id: number;
  rev: number;
  fields: Record<string, unknown>;
  relations?: RawRelation[];
  url: string;
}

export interface RawRelation {
  rel: string;
  url: string;
  attributes?: {
    name?: string;
    comment?: string;
    resourceSize?: number;
    isLocked?: boolean;
  };
}

export interface RawWiqlResult {
  queryType: 'flat' | 'tree' | 'oneHop';
  queryResultType?: string;
  workItems?: Array<{ id: number }>;
  workItemRelations?: Array<{
    rel?: string | null;
    source?: { id: number } | null;
    target: { id: number };
  }>;
}

export interface RawComment {
  id: number;
  text?: string;
  createdBy?: RawIdentity;
  createdDate: string;
  modifiedBy?: RawIdentity;
  modifiedDate?: string;
  isDeleted?: boolean;
}

export interface RawCommentList {
  totalCount?: number;
  count?: number;
  comments: RawComment[];
  nextPage?: string;
  continuationToken?: string;
}

export interface RawUpdate {
  id: number;
  rev: number;
  revisedBy?: RawIdentity;
  revisedDate: string;
  fields?: Record<string, { oldValue?: unknown; newValue?: unknown }>;
  relations?: {
    added?: RawRelation[];
    removed?: RawRelation[];
    updated?: RawRelation[];
  };
}

export interface RawWorkItemType {
  name: string;
  color?: string;
  description?: string;
  isDisabled?: boolean;
  icon?: { id?: string };
  states?: Array<{ name: string; color?: string; category?: string }>;
}

export interface RawQueryNode {
  id: string;
  name: string;
  path: string;
  isFolder?: boolean;
  isPublic?: boolean;
  hasChildren?: boolean;
  queryType?: 'flat' | 'tree' | 'oneHop';
  children?: RawQueryNode[];
}

export interface RawClassificationNode {
  id: number;
  name: string;
  path?: string;
  children?: RawClassificationNode[];
}

export interface RawTeamIteration {
  id: string;
  name: string;
  path: string;
  attributes?: { startDate?: string | null; finishDate?: string | null; timeFrame?: string };
}

export interface RawBacklogLevel {
  id: string;
  name: string;
  rank: number;
  isHidden?: boolean;
  workItemTypes?: Array<{ name: string }>;
}

export interface RawBacklogItems {
  workItems?: Array<{ target: { id: number } }>;
}
