import type { PolicyEvaluation, PullRequestActionInput, PullRequestDetail } from '@pocket/shared';
import { blockingPolicies, describeBlockers } from './policies';
import { mergePresentation } from './status';

export type PullRequestAction = PullRequestActionInput['action'];

export interface ActionAvailability {
  /** The action makes sense for this pull request's state. */
  visible: boolean;
  /** Present when it applies but cannot be used right now; says why and what to do. */
  blockedReason?: string;
}

export type ActionAvailabilities = Record<PullRequestAction | 'vote', ActionAvailability>;

const HIDDEN: ActionAvailability = { visible: false };
const OK: ActionAvailability = { visible: true };

/**
 * What the signed-in user can do with this pull request. Policies are optional because they load
 * separately: until they arrive we do not block, the server stays the final judge.
 */
export function actionAvailability(
  pr: PullRequestDetail,
  policies?: readonly PolicyEvaluation[],
): ActionAvailabilities {
  const active = pr.status === 'active';
  const merge = mergePresentation(pr.mergeStatus);
  const mergeBlock = merge?.blocksCompletion
    ? pr.mergeStatus === 'conflicts'
      ? 'This pull request has merge conflicts. Resolve them in the source branch first.'
      : 'The merge check failed. Update the source branch and try again.'
    : undefined;
  const draftBlock = pr.isDraft ? 'This is a draft. Publish it first.' : undefined;
  const blockers = blockingPolicies(policies);
  const policyAdvice = pr.hasAutoComplete
    ? 'Auto-complete will merge it once they pass.'
    : 'Set auto-complete to merge once they pass.';
  const policyBlock =
    blockers.length > 0 ? `${describeBlockers(blockers)}. ${policyAdvice}` : undefined;

  const available = (reason?: string): ActionAvailability =>
    reason ? { visible: true, blockedReason: reason } : OK;

  return {
    vote: active ? OK : HIDDEN,
    complete: active ? available(draftBlock ?? mergeBlock ?? policyBlock) : HIDDEN,
    setAutoComplete: active && !pr.hasAutoComplete ? available(draftBlock ?? mergeBlock) : HIDDEN,
    cancelAutoComplete: active && pr.hasAutoComplete ? OK : HIDDEN,
    abandon: active ? OK : HIDDEN,
    reactivate: pr.status === 'abandoned' ? OK : HIDDEN,
    draft: active && !pr.isDraft ? OK : HIDDEN,
    publish: active && pr.isDraft ? OK : HIDDEN,
  };
}

export const hasAnyAction = (availability: ActionAvailabilities): boolean =>
  Object.values(availability).some((entry) => entry.visible);

/** Copy for the confirmation sheet and the toast of each simple (option-less) action. */
export interface ActionCopy {
  title: string;
  description: string;
  confirmLabel: string;
  success: string;
  danger?: boolean;
}

export const ACTION_COPY: Record<
  Exclude<PullRequestAction, 'complete' | 'setAutoComplete'>,
  ActionCopy
> = {
  abandon: {
    title: 'Abandon this pull request?',
    description: 'It will be closed without merging. You can reactivate it later.',
    confirmLabel: 'Abandon',
    success: 'Pull request abandoned.',
    danger: true,
  },
  reactivate: {
    title: 'Reactivate this pull request?',
    description: 'It will open again for review and completion.',
    confirmLabel: 'Reactivate',
    success: 'Pull request reactivated.',
  },
  draft: {
    title: 'Mark as draft?',
    description: 'It cannot be completed until you publish it again.',
    confirmLabel: 'Mark as draft',
    success: 'Marked as draft.',
  },
  publish: {
    title: 'Publish this pull request?',
    description: 'It leaves draft state and is ready for review and completion.',
    confirmLabel: 'Publish',
    success: 'Pull request published.',
  },
  cancelAutoComplete: {
    title: 'Cancel auto-complete?',
    description: 'It will no longer merge automatically when the checks pass.',
    confirmLabel: 'Cancel auto-complete',
    success: 'Auto-complete cancelled.',
  },
};

export const COMPLETE_SUCCESS = 'Pull request completed.';
export const AUTO_COMPLETE_SUCCESS = 'Auto-complete is set. It will merge when the checks pass.';
