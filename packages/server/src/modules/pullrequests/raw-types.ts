import type { RawIdentity } from '../../core/mapping';
import type { RawGitChange } from '../git/raw-types';

export interface RawReviewer extends RawIdentity {
  vote?: number;
  isRequired?: boolean;
  hasDeclined?: boolean;
  isFlagged?: boolean;
}

export interface RawCompletionOptions {
  deleteSourceBranch?: boolean;
  squashMerge?: boolean;
  mergeStrategy?: string;
  bypassPolicy?: boolean;
  transitionWorkItems?: boolean;
}

export interface RawCommitRef {
  commitId: string;
}

export interface RawPullRequest {
  pullRequestId: number;
  status: string;
  createdBy?: RawIdentity;
  creationDate: string;
  closedDate?: string;
  closedBy?: RawIdentity;
  title: string;
  description?: string;
  sourceRefName: string;
  targetRefName: string;
  mergeStatus?: string;
  mergeFailureMessage?: string;
  isDraft?: boolean;
  repository: { id: string; name: string; project?: { id: string; name: string } };
  lastMergeSourceCommit?: RawCommitRef;
  lastMergeTargetCommit?: RawCommitRef;
  lastMergeCommit?: RawCommitRef;
  reviewers?: RawReviewer[];
  labels?: { name: string; active?: boolean }[];
  autoCompleteSetBy?: RawIdentity;
  completionOptions?: RawCompletionOptions;
}

export interface RawThreadComment {
  id: number;
  parentCommentId?: number;
  author?: RawIdentity;
  content?: string;
  publishedDate: string;
  lastUpdatedDate?: string;
  commentType?: string;
  isDeleted?: boolean;
  usersLiked?: unknown[];
}

export interface RawFilePosition {
  line: number;
  offset?: number;
}

export interface RawThreadContext {
  filePath?: string;
  leftFileStart?: RawFilePosition;
  leftFileEnd?: RawFilePosition;
  rightFileStart?: RawFilePosition;
  rightFileEnd?: RawFilePosition;
}

export interface RawThread {
  id: number;
  status?: string;
  publishedDate: string;
  lastUpdatedDate?: string;
  comments?: RawThreadComment[];
  threadContext?: RawThreadContext | null;
  isDeleted?: boolean;
}

export interface RawIteration {
  id: number;
  description?: string;
  createdDate: string;
  author?: RawIdentity;
  sourceRefCommit?: RawCommitRef;
  targetRefCommit?: RawCommitRef;
  commonRefCommit?: RawCommitRef;
}

export interface RawIterationChange extends RawGitChange {
  changeTrackingId?: number;
}

export interface RawIterationChanges {
  changeEntries?: RawIterationChange[];
  nextSkip?: number;
  nextTop?: number;
}

export interface RawPolicyEvaluation {
  evaluationId: string;
  status: string;
  configuration: {
    isEnabled?: boolean;
    isBlocking?: boolean;
    type: { displayName: string };
    settings?: Record<string, unknown>;
  };
  context?: Record<string, unknown> | null;
}

export interface RawWorkItemRef {
  id: string | number;
}
