import type { IdentityRef, RepoRef } from './common';
import type { FileChange } from './git';
import type { LinkedWorkItem } from './workitems';

export type PullRequestStatus = 'active' | 'abandoned' | 'completed';

/** ADO reviewer votes. */
export const REVIEW_VOTES = {
  approved: 10,
  approvedWithSuggestions: 5,
  none: 0,
  waitingForAuthor: -5,
  rejected: -10,
} as const;

export type ReviewVote = (typeof REVIEW_VOTES)[keyof typeof REVIEW_VOTES];

export interface Reviewer {
  identity: IdentityRef;
  vote: number;
  isRequired: boolean;
  hasDeclined: boolean;
  isFlagged: boolean;
  /** True for team/group reviewers. */
  isContainer: boolean;
}

export interface PullRequestSummary {
  id: number;
  repo: RepoRef;
  title: string;
  status: PullRequestStatus;
  isDraft: boolean;
  createdBy: IdentityRef;
  creationDate: string;
  closedDate?: string;
  /** Short branch names. */
  sourceBranch: string;
  targetBranch: string;
  mergeStatus?: string;
  reviewers: Reviewer[];
  labels: string[];
  hasAutoComplete: boolean;
  webUrl: string;
}

export interface CompletionOptions {
  deleteSourceBranch: boolean;
  squashMerge: boolean;
  mergeStrategy?: 'noFastForward' | 'squash' | 'rebase' | 'rebaseMerge';
  bypassPolicy: boolean;
  transitionWorkItems: boolean;
}

export interface PullRequestDetail extends PullRequestSummary {
  /** Markdown. */
  description?: string;
  mergeFailureMessage?: string;
  autoCompleteSetBy?: IdentityRef;
  completionOptions?: CompletionOptions;
  completedBy?: IdentityRef;
  sourceCommitId?: string;
  targetCommitId?: string;
  lastMergeCommitId?: string;
  workItems: LinkedWorkItem[];
  /** The signed-in user's current vote, when they are a reviewer. */
  myVote?: number;
  canActAsReviewer: boolean;
}

export type ThreadStatus =
  'active' | 'fixed' | 'wontFix' | 'closed' | 'byDesign' | 'pending' | 'unknown';

export interface PullRequestComment {
  id: number;
  parentCommentId?: number;
  author: IdentityRef;
  /** Markdown. */
  content?: string;
  publishedDate: string;
  lastUpdatedDate: string;
  commentType: 'text' | 'system' | 'codeChange' | 'unknown';
  isDeleted: boolean;
  likeCount: number;
}

export interface ThreadAnchor {
  filePath: string;
  /** 1-based line range; absent for a comment on the whole file. */
  startLine?: number;
  endLine?: number;
  /** "right" is the new (source) side, "left" the old (target) side. */
  side: 'left' | 'right';
}

export interface PullRequestThread {
  id: number;
  status: ThreadStatus;
  isSystem: boolean;
  anchor?: ThreadAnchor;
  publishedDate: string;
  lastUpdatedDate: string;
  comments: PullRequestComment[];
}

export interface PullRequestIteration {
  id: number;
  description?: string;
  createdDate: string;
  author?: IdentityRef;
  sourceCommitId?: string;
  targetCommitId?: string;
  commonCommitId?: string;
}

export interface PullRequestChanges {
  iteration: number;
  changes: FileChange[];
  truncated: boolean;
}

export type PolicyStatus =
  'approved' | 'rejected' | 'running' | 'queued' | 'notApplicable' | 'broken';

export interface PolicyEvaluation {
  id: string;
  name: string;
  status: PolicyStatus;
  isBlocking: boolean;
  isEnabled: boolean;
  /** Present for build-validation policies. */
  buildId?: number;
  message?: string;
}
