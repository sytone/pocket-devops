import type {
  CompletionOptions,
  PullRequestDetail,
  ReviewVote,
  ThreadStatus,
} from '@pocket/shared';
import type {
  CreateThreadInput,
  PullRequestActionInput,
  ReplyInput,
  ThreadStatusInput,
  VoteInput,
} from '@pocket/shared';

export type MergeStrategy = NonNullable<CompletionOptions['mergeStrategy']>;

export interface MergeStrategyOption {
  value: MergeStrategy;
  label: string;
  description: string;
}

export const MERGE_STRATEGIES: readonly MergeStrategyOption[] = [
  {
    value: 'noFastForward',
    label: 'Merge (no fast-forward)',
    description: 'Keeps every commit and adds a merge commit.',
  },
  {
    value: 'squash',
    label: 'Squash merge',
    description: 'Combines all commits into one on the target branch.',
  },
  {
    value: 'rebase',
    label: 'Rebase and fast-forward',
    description: 'Replays the commits on the target. No merge commit.',
  },
  {
    value: 'rebaseMerge',
    label: 'Semi-linear merge',
    description: 'Rebases the commits, then adds a merge commit.',
  },
];

export const mergeStrategyLabel = (strategy: MergeStrategy | undefined): string =>
  MERGE_STRATEGIES.find((option) => option.value === strategy)?.label ?? MERGE_STRATEGIES[0]!.label;

export interface CompletionChoices {
  mergeStrategy: MergeStrategy;
  deleteSourceBranch: boolean;
  transitionWorkItems: boolean;
}

/** Start from what the pull request already has set (auto-complete) and fall back to the server's defaults. */
export function defaultCompletionChoices(
  pr: Pick<PullRequestDetail, 'completionOptions'>,
): CompletionChoices {
  const existing = pr.completionOptions;
  return {
    mergeStrategy: existing?.mergeStrategy ?? (existing?.squashMerge ? 'squash' : 'noFastForward'),
    deleteSourceBranch: existing?.deleteSourceBranch ?? false,
    transitionWorkItems: existing?.transitionWorkItems ?? true,
  };
}

export const voteBody = (vote: ReviewVote): VoteInput => ({ vote });

export interface NewThread {
  content: string;
  filePath?: string;
  line?: number;
  side?: 'left' | 'right';
}

/** A line only makes sense with a file, so it is dropped otherwise. */
export function threadBody(thread: NewThread): CreateThreadInput {
  const body: CreateThreadInput = { content: thread.content.trim() };
  if (thread.filePath) {
    body.filePath = thread.filePath;
    if (thread.line !== undefined) {
      body.line = thread.line;
      body.side = thread.side ?? 'right';
    }
  }
  return body;
}

export const replyBody = (content: string, parentCommentId: number): ReplyInput => ({
  content: content.trim(),
  parentCommentId,
});

export const threadStatusBody = (status: Exclude<ThreadStatus, 'unknown'>): ThreadStatusInput => ({
  status,
});

/** Completion options are only meaningful when completing or arming auto-complete. */
export function actionBody(
  action: PullRequestActionInput['action'],
  choices?: CompletionChoices,
): PullRequestActionInput {
  if ((action === 'complete' || action === 'setAutoComplete') && choices) {
    return {
      action,
      mergeStrategy: choices.mergeStrategy,
      deleteSourceBranch: choices.deleteSourceBranch,
      transitionWorkItems: choices.transitionWorkItems,
    };
  }
  return { action };
}
