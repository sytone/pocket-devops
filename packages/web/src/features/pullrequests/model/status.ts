import {
  CircleCheck,
  CircleX,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GitPullRequestDraft,
  Hourglass,
  ShieldAlert,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import type { PullRequestSummary, Tone } from '@pocket/shared';

/** What a reader sees: a draft is an active pull request with a flag, but it reads as its own state. */
export type PullRequestState = 'draft' | 'active' | 'completed' | 'abandoned';

export interface Presentation {
  label: string;
  tone: Tone;
  icon: LucideIcon;
}

const STATE: Record<PullRequestState, Presentation> = {
  active: { label: 'Active', tone: 'info', icon: GitPullRequest },
  draft: { label: 'Draft', tone: 'neutral', icon: GitPullRequestDraft },
  completed: { label: 'Completed', tone: 'success', icon: GitMerge },
  abandoned: { label: 'Abandoned', tone: 'neutral', icon: GitPullRequestClosed },
};

export function pullRequestState(
  pr: Pick<PullRequestSummary, 'status' | 'isDraft'>,
): PullRequestState {
  return pr.status === 'active' && pr.isDraft ? 'draft' : pr.status;
}

export const statePresentation = (state: PullRequestState): Presentation => STATE[state];

export interface MergePresentation extends Presentation {
  /** The merge itself cannot happen until this is fixed. */
  blocksCompletion: boolean;
}

/** Azure DevOps merge states: notSet, queued, conflicts, succeeded, rejectedByPolicy, failure. */
export function mergePresentation(status: string | undefined): MergePresentation | undefined {
  switch (status) {
    case 'succeeded':
      return {
        label: 'No merge conflicts',
        tone: 'success',
        icon: CircleCheck,
        blocksCompletion: false,
      };
    case 'conflicts':
      return {
        label: 'Merge conflicts',
        tone: 'danger',
        icon: TriangleAlert,
        blocksCompletion: true,
      };
    case 'failure':
      return { label: 'Merge check failed', tone: 'danger', icon: CircleX, blocksCompletion: true };
    case 'rejectedByPolicy':
      return {
        label: 'Merge rejected by policy',
        tone: 'warning',
        icon: ShieldAlert,
        blocksCompletion: false,
      };
    case 'queued':
      return {
        label: 'Checking for conflicts',
        tone: 'running',
        icon: Hourglass,
        blocksCompletion: false,
      };
    default:
      return undefined;
  }
}

/** Merge problems worth a hint on a list row; the happy path stays quiet. */
export function mergeProblem(status: string | undefined): MergePresentation | undefined {
  const presentation = mergePresentation(status);
  return presentation?.blocksCompletion ? presentation : undefined;
}
