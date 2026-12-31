import { z } from 'zod';
import { MAX_COMMENT_LENGTH, MAX_PR_DESCRIPTION_LENGTH } from './ado';

/**
 * Request schemas. They double as the single source of truth for the query strings the web
 * app sends and the validation the server performs.
 */

const csv = z
  .string()
  .transform((v) =>
    v
      ? v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined,
  )
  .optional();

const intParam = (def: number, min: number, max: number) =>
  z.coerce.number<number>().int().min(min).max(max).default(def);

const bool = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => v === 'true' || v === '1');

// ---------------------------------------------------------------------------------------------
// Work items
// ---------------------------------------------------------------------------------------------

export const WORK_ITEM_SCOPES = [
  'assignedToMe',
  'createdByMe',
  'following',
  'mentioned',
  'recent',
  'all',
] as const;
export type WorkItemScope = (typeof WORK_ITEM_SCOPES)[number];

export const WORK_ITEM_STATE_FILTERS = ['open', 'closed', 'all'] as const;
export const WORK_ITEM_SORTS = ['changed', 'created', 'priority', 'id'] as const;

export const workItemListQuerySchema = z.object({
  scope: z.enum(WORK_ITEM_SCOPES).default('assignedToMe'),
  stateFilter: z.enum(WORK_ITEM_STATE_FILTERS).default('open'),
  states: csv,
  types: csv,
  assignedTo: z.string().trim().max(200).optional(),
  q: z.string().trim().max(200).optional(),
  areaPath: z.string().trim().max(500).optional(),
  iterationPath: z.string().trim().max(500).optional(),
  tag: z.string().trim().max(100).optional(),
  sort: z.enum(WORK_ITEM_SORTS).default('changed'),
  limit: intParam(30, 1, 100),
  offset: intParam(0, 0, 20000),
});
export type WorkItemListQuery = z.input<typeof workItemListQuerySchema>;
export type WorkItemListParams = z.output<typeof workItemListQuerySchema>;

const identityValue = z.string().trim().min(1).max(320);

export const updateWorkItemSchema = z
  .object({
    title: z.string().trim().min(1).max(255),
    state: z.string().trim().min(1).max(100),
    /** Unique name / email, or null to unassign. */
    assignedTo: identityValue.nullable(),
    priority: z.number().int().min(1).max(4),
    tags: z.array(z.string().trim().min(1).max(100)).max(50),
    /** HTML. */
    description: z.string().max(200_000),
    acceptanceCriteria: z.string().max(200_000),
    reproSteps: z.string().max(200_000),
    areaPath: z.string().trim().min(1).max(500),
    iterationPath: z.string().trim().min(1).max(500),
    effort: z.number().min(0).max(10_000),
    remainingWork: z.number().min(0).max(10_000),
    severity: z.string().trim().min(1).max(50),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update.' });
export type UpdateWorkItemInput = z.infer<typeof updateWorkItemSchema>;

export const createWorkItemSchema = z
  .object({
    type: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(255),
    description: z.string().max(200_000).optional(),
    assignedTo: identityValue.optional(),
    priority: z.number().int().min(1).max(4).optional(),
    tags: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
    areaPath: z.string().trim().min(1).max(500).optional(),
    iterationPath: z.string().trim().min(1).max(500).optional(),
    parentId: z.number().int().positive().optional(),
  })
  .strict();
export type CreateWorkItemInput = z.infer<typeof createWorkItemSchema>;

export const addCommentSchema = z.object({ text: z.string().trim().min(1).max(30_000) }).strict();
export type AddCommentInput = z.infer<typeof addCommentSchema>;

// ---------------------------------------------------------------------------------------------
// Git & pull requests
// ---------------------------------------------------------------------------------------------

export const versionQuerySchema = z.object({
  version: z.string().trim().max(500).optional(),
  versionType: z.enum(['branch', 'tag', 'commit']).default('branch'),
});

export const pathQuerySchema = z.object({
  path: z.string().trim().max(2000).default('/'),
});

export const treeQuerySchema = versionQuerySchema.merge(pathQuerySchema);
export const fileQuerySchema = versionQuerySchema.extend({
  path: z.string().trim().min(1).max(2000),
});

export const commitListQuerySchema = versionQuerySchema.extend({
  path: z.string().trim().max(2000).optional(),
  author: z.string().trim().max(200).optional(),
  limit: intParam(30, 1, 100),
  offset: intParam(0, 0, 10000),
});

export const diffQuerySchema = z.object({
  path: z.string().trim().min(1).max(2000),
  iteration: z.coerce.number<number>().int().positive().optional(),
});

export const iterationQuerySchema = z.object({
  iteration: z.coerce.number<number>().int().positive().optional(),
});

export const refListQuerySchema = z.object({
  kind: z.enum(['heads', 'tags']).default('heads'),
  q: z.string().trim().max(200).optional(),
  withStats: bool,
});

export const compareQuerySchema = z.object({
  base: z.string().trim().min(1).max(500),
  target: z.string().trim().min(1).max(500),
});

export const PR_STATUS_FILTERS = ['active', 'completed', 'abandoned', 'all'] as const;
export const PR_ROLES = ['any', 'createdByMe', 'reviewingMe'] as const;

export const pullRequestListQuerySchema = z.object({
  status: z.enum(PR_STATUS_FILTERS).default('active'),
  role: z.enum(PR_ROLES).default('any'),
  repo: z.string().trim().max(200).optional(),
  q: z.string().trim().max(200).optional(),
  targetBranch: z.string().trim().max(500).optional(),
  limit: intParam(30, 1, 100),
  offset: intParam(0, 0, 2000),
});
export type PullRequestListQuery = z.input<typeof pullRequestListQuerySchema>;
export type PullRequestListParams = z.output<typeof pullRequestListQuerySchema>;

export const updateDescriptionSchema = z
  .object({
    description: z.string().max(MAX_PR_DESCRIPTION_LENGTH),
    // A longer existing description must still be possible to shorten.
    expectedDescription: z.string(),
  })
  .strict();
export type UpdateDescriptionInput = z.infer<typeof updateDescriptionSchema>;

export const voteSchema = z
  .object({
    vote: z.union([z.literal(10), z.literal(5), z.literal(0), z.literal(-5), z.literal(-10)]),
  })
  .strict();
export type VoteInput = z.infer<typeof voteSchema>;

export const createThreadSchema = z
  .object({
    content: z.string().trim().min(1).max(MAX_COMMENT_LENGTH),
    status: z.enum(['active', 'closed']).default('active'),
    filePath: z.string().trim().min(1).max(2000).optional(),
    line: z.number().int().positive().optional(),
    side: z.enum(['left', 'right']).default('right'),
  })
  .strict();
export type CreateThreadInput = z.input<typeof createThreadSchema>;

export const replySchema = z
  .object({
    content: z.string().trim().min(1).max(MAX_COMMENT_LENGTH),
    parentCommentId: z.number().int().positive(),
  })
  .strict();
export type ReplyInput = z.infer<typeof replySchema>;

export const threadStatusSchema = z
  .object({ status: z.enum(['active', 'fixed', 'wontFix', 'closed', 'byDesign', 'pending']) })
  .strict();
export type ThreadStatusInput = z.infer<typeof threadStatusSchema>;

export const PR_ACTIONS = [
  'publish',
  'draft',
  'abandon',
  'reactivate',
  'complete',
  'setAutoComplete',
  'cancelAutoComplete',
] as const;

export const pullRequestActionSchema = z
  .object({
    action: z.enum(PR_ACTIONS),
    deleteSourceBranch: z.boolean().optional(),
    mergeStrategy: z.enum(['noFastForward', 'squash', 'rebase', 'rebaseMerge']).optional(),
    transitionWorkItems: z.boolean().optional(),
  })
  .strict();
export type PullRequestActionInput = z.infer<typeof pullRequestActionSchema>;

// ---------------------------------------------------------------------------------------------
// Pipelines
// ---------------------------------------------------------------------------------------------

export const RUN_STATUS_FILTERS = ['all', 'inProgress', 'completed', 'notStarted'] as const;
export const RUN_RESULT_FILTERS = [
  'succeeded',
  'partiallySucceeded',
  'failed',
  'canceled',
] as const;

export const runListQuerySchema = z.object({
  definitionId: z.coerce.number<number>().int().positive().optional(),
  status: z.enum(RUN_STATUS_FILTERS).default('all'),
  result: z.enum(RUN_RESULT_FILTERS).optional(),
  branch: z.string().trim().max(500).optional(),
  requestedBy: z.enum(['me']).optional(),
  reason: z.enum(['manual', 'ci', 'pullRequest', 'schedule']).optional(),
  limit: intParam(30, 1, 100),
  continuationToken: z.string().trim().max(500).optional(),
});
export type RunListQuery = z.input<typeof runListQuerySchema>;
export type RunListParams = z.output<typeof runListQuerySchema>;

export const pipelineListQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
});

export const queueRunSchema = z
  .object({
    definitionId: z.number().int().positive(),
    branch: z.string().trim().min(1).max(500).optional(),
    templateParameters: z.record(z.string().max(200), z.string().max(10_000)).optional(),
    variables: z.record(z.string().max(200), z.string().max(10_000)).optional(),
  })
  .strict();
export type QueueRunInput = z.infer<typeof queueRunSchema>;

export const retryStageSchema = z
  .object({ forceRetryAllJobs: z.boolean().default(false) })
  .strict();

export const logQuerySchema = z.object({
  start: z.coerce.number<number>().int().min(1).default(1),
  end: z.coerce.number<number>().int().min(1).optional(),
  limit: intParam(1000, 1, 5000),
});

// ---------------------------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------------------------

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  limit: intParam(25, 1, 100),
  offset: intParam(0, 0, 5000),
  repo: z.string().trim().max(200).optional(),
});

// ---------------------------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------------------------

export const loginSchema = z.object({ code: z.string().trim().min(1).max(200) }).strict();
