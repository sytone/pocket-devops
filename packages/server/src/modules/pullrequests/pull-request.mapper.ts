import type {
  CompletionOptions,
  LinkedWorkItem,
  PolicyEvaluation,
  PolicyStatus,
  PullRequestComment,
  PullRequestDetail,
  PullRequestIteration,
  PullRequestStatus,
  PullRequestSummary,
  PullRequestThread,
  Reviewer,
  ThreadAnchor,
  ThreadStatus,
} from '@pocket/shared';
import type { WebLinks } from '../../core/http/web-links';
import { isRealDate, mapIdentity, mapIdentityOrUnknown, shortRefName } from '../../core/mapping';
import type {
  RawCompletionOptions,
  RawIteration,
  RawPolicyEvaluation,
  RawPullRequest,
  RawReviewer,
  RawThread,
  RawThreadComment,
  RawThreadContext,
} from './raw-types';

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;

const asNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

// --- reviewers ------------------------------------------------------------------------------

export function mapReviewer(raw: RawReviewer): Reviewer {
  return {
    identity: mapIdentityOrUnknown(raw),
    vote: raw.vote ?? 0,
    isRequired: raw.isRequired === true,
    hasDeclined: raw.hasDeclined === true,
    isFlagged: raw.isFlagged === true,
    isContainer: raw.isContainer === true,
  };
}

const voteRank = (vote: number): number => (vote === 0 ? 1 : 0);

/** Required first, then people who have voted, people before groups, then by name. */
export function sortReviewers(reviewers: Reviewer[]): Reviewer[] {
  return [...reviewers].sort(
    (a, b) =>
      Number(b.isRequired) - Number(a.isRequired) ||
      voteRank(a.vote) - voteRank(b.vote) ||
      Number(a.isContainer) - Number(b.isContainer) ||
      a.identity.displayName.localeCompare(b.identity.displayName, undefined, {
        sensitivity: 'base',
      }),
  );
}

// --- pull requests ------------------------------------------------------------------------------

function mapStatus(raw: string): PullRequestStatus {
  return raw === 'completed' || raw === 'abandoned' ? raw : 'active';
}

export function mapPullRequest(
  raw: RawPullRequest,
  project: string,
  links: WebLinks,
): PullRequestSummary {
  return {
    id: raw.pullRequestId,
    repo: { id: raw.repository.id, name: raw.repository.name },
    title: raw.title,
    status: mapStatus(raw.status),
    isDraft: raw.isDraft === true,
    createdBy: mapIdentityOrUnknown(raw.createdBy),
    creationDate: raw.creationDate,
    closedDate: isRealDate(raw.closedDate) ? raw.closedDate : undefined,
    sourceBranch: shortRefName(raw.sourceRefName),
    targetBranch: shortRefName(raw.targetRefName),
    mergeStatus: raw.mergeStatus,
    reviewers: sortReviewers((raw.reviewers ?? []).map(mapReviewer)),
    labels: (raw.labels ?? []).filter((label) => label.active !== false).map((label) => label.name),
    hasAutoComplete: raw.autoCompleteSetBy !== undefined,
    webUrl: links.pullRequest(project, raw.repository.name, raw.pullRequestId),
  };
}

function mapCompletionOptions(
  raw: RawCompletionOptions | undefined,
): CompletionOptions | undefined {
  if (!raw) return undefined;
  const strategy = raw.mergeStrategy as CompletionOptions['mergeStrategy'] | undefined;
  return {
    deleteSourceBranch: raw.deleteSourceBranch === true,
    squashMerge: raw.squashMerge === true || strategy === 'squash',
    mergeStrategy: strategy ?? (raw.squashMerge ? 'squash' : undefined),
    bypassPolicy: raw.bypassPolicy === true,
    transitionWorkItems: raw.transitionWorkItems !== false,
  };
}

export function mapPullRequestDetail(
  raw: RawPullRequest,
  project: string,
  links: WebLinks,
  workItems: LinkedWorkItem[],
  currentUserId: string,
): PullRequestDetail {
  const summary = mapPullRequest(raw, project, links);
  const mine = summary.reviewers.find((reviewer) => reviewer.identity.id === currentUserId);
  return {
    ...summary,
    description: raw.description,
    mergeFailureMessage: raw.mergeFailureMessage,
    autoCompleteSetBy: mapIdentity(raw.autoCompleteSetBy),
    completionOptions: mapCompletionOptions(raw.completionOptions),
    completedBy: summary.status === 'active' ? undefined : mapIdentity(raw.closedBy),
    sourceCommitId: raw.lastMergeSourceCommit?.commitId,
    targetCommitId: raw.lastMergeTargetCommit?.commitId,
    lastMergeCommitId: raw.lastMergeCommit?.commitId,
    workItems,
    myVote: mine?.vote,
    canActAsReviewer: summary.status === 'active',
  };
}

// --- discussion ---------------------------------------------------------------------------------

const THREAD_STATUSES: readonly ThreadStatus[] = [
  'active',
  'fixed',
  'wontFix',
  'closed',
  'byDesign',
  'pending',
];

function mapThreadStatus(raw: string | undefined): ThreadStatus {
  return THREAD_STATUSES.find((status) => status === raw) ?? 'unknown';
}

function mapCommentType(raw: string | undefined): PullRequestComment['commentType'] {
  return raw === 'text' || raw === 'system' || raw === 'codeChange' ? raw : 'unknown';
}

export function mapThreadComment(raw: RawThreadComment): PullRequestComment {
  return {
    id: raw.id,
    parentCommentId: raw.parentCommentId ? raw.parentCommentId : undefined,
    author: mapIdentityOrUnknown(raw.author),
    content: raw.content,
    publishedDate: raw.publishedDate,
    lastUpdatedDate: raw.lastUpdatedDate ?? raw.publishedDate,
    commentType: mapCommentType(raw.commentType),
    isDeleted: raw.isDeleted === true,
    likeCount: raw.usersLiked?.length ?? 0,
  };
}

export function mapAnchor(context: RawThreadContext | null | undefined): ThreadAnchor | undefined {
  if (!context?.filePath) return undefined;
  const side = context.rightFileStart ? 'right' : context.leftFileStart ? 'left' : undefined;
  if (!side) return { filePath: context.filePath, side: 'right' };
  const start = side === 'right' ? context.rightFileStart : context.leftFileStart;
  const end = side === 'right' ? context.rightFileEnd : context.leftFileEnd;
  return {
    filePath: context.filePath,
    startLine: start?.line,
    endLine: end?.line ?? start?.line,
    side,
  };
}

/**
 * Threads whose comments were all deleted are hidden. A thread is "system" when ADO wrote it
 * (votes, policy updates…), which it marks with system comments and no discussion status;
 * bots that post real feedback as system comments still carry a status.
 */
export function mapThread(raw: RawThread): PullRequestThread | undefined {
  const comments = (raw.comments ?? []).map(mapThreadComment);
  const visible = comments.filter((comment) => !comment.isDeleted);
  if (raw.isDeleted || visible.length === 0) return undefined;
  const status = mapThreadStatus(raw.status);
  return {
    id: raw.id,
    status,
    isSystem: status === 'unknown' && visible.every((comment) => comment.commentType === 'system'),
    anchor: mapAnchor(raw.threadContext),
    publishedDate: raw.publishedDate,
    lastUpdatedDate: raw.lastUpdatedDate ?? raw.publishedDate,
    comments: visible,
  };
}

export function mapIteration(raw: RawIteration): PullRequestIteration {
  return {
    id: raw.id,
    description: raw.description,
    createdDate: raw.createdDate,
    author: mapIdentity(raw.author),
    sourceCommitId: raw.sourceRefCommit?.commitId,
    targetCommitId: raw.targetRefCommit?.commitId,
    commonCommitId: raw.commonRefCommit?.commitId,
  };
}

// --- policies -----------------------------------------------------------------------------------

const POLICY_STATUSES: readonly PolicyStatus[] = [
  'approved',
  'rejected',
  'running',
  'queued',
  'notApplicable',
  'broken',
];

/** Worst first, so what blocks a merge is at the top. */
const POLICY_ORDER: Record<PolicyStatus, number> = {
  rejected: 0,
  broken: 1,
  running: 2,
  queued: 3,
  approved: 4,
  notApplicable: 5,
};

function policyName(type: string, settings: Record<string, unknown>): string {
  if (type === 'Build') return asString(settings.displayName) ?? 'Build';
  if (type === 'Status') {
    const parts = [asString(settings.statusGenre), asString(settings.statusName)].filter(Boolean);
    return parts.length > 0 ? parts.join('/') : 'Status check';
  }
  return type;
}

function policyMessage(type: string, settings: Record<string, unknown>): string | undefined {
  const custom = asString(settings.message);
  if (custom) return custom;
  const minimum = asNumber(settings.minimumApproverCount);
  if (type === 'Minimum number of reviewers' && minimum) {
    return `At least ${minimum} approval${minimum === 1 ? '' : 's'} needed`;
  }
  return undefined;
}

export function mapPolicy(raw: RawPolicyEvaluation): PolicyEvaluation {
  const settings = raw.configuration.settings ?? {};
  const type = raw.configuration.type.displayName;
  return {
    id: raw.evaluationId,
    name: policyName(type, settings),
    status: POLICY_STATUSES.find((status) => status === raw.status) ?? 'queued',
    isBlocking: raw.configuration.isBlocking === true,
    isEnabled: raw.configuration.isEnabled !== false,
    buildId: asNumber(raw.context?.buildId),
    message: policyMessage(type, settings),
  };
}

export function sortPolicies(policies: PolicyEvaluation[]): PolicyEvaluation[] {
  return [...policies].sort(
    (a, b) =>
      POLICY_ORDER[a.status] - POLICY_ORDER[b.status] ||
      Number(b.isBlocking) - Number(a.isBlocking) ||
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
}
