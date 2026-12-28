import type { RunDetail, RunReason, RunSummary } from '@pocket/shared';
import { ApiError } from '@/api/client';
import { formatDuration } from '@/lib/format';
import type { QueuePrefill } from './queue';
import { isActiveStatus } from './status';

/** Azure DevOps runs schedules as this service identity. */
export const SERVICE_IDENTITY = 'Microsoft.VisualStudio.Services.TFS';

type SchedulingFields = Pick<RunSummary, 'reason' | 'requestedFor'>;

export function isScheduledRun(run: SchedulingFields): boolean {
  return run.reason === 'schedule' || run.requestedFor?.displayName === SERVICE_IDENTITY;
}

/** Who to show as the requester: scheduled runs are not a person. */
export function requesterLabel(run: SchedulingFields): string {
  if (isScheduledRun(run)) return 'Scheduled';
  return run.requestedFor?.displayName || 'Unknown';
}

export const REASON_LABELS: Record<RunReason, string> = {
  manual: 'Manual',
  ci: 'CI',
  pullRequest: 'Pull request',
  schedule: 'Scheduled',
  resourceTrigger: 'Resource trigger',
  other: 'Other',
};

export const reasonLabel = (reason: RunReason): string => REASON_LABELS[reason];

/** The server turns "refs/pull/12/merge" into "PR 12"; such a run has no branch to re-queue. */
export const isPullRequestRun = (run: Pick<RunSummary, 'branch' | 'pullRequestId'>): boolean =>
  run.pullRequestId !== undefined || /^PR \d+$/.test(run.branch);

/** Branch to prefill when running again: PR runs fall back to the pipeline's default branch. */
export const rerunBranch = (
  run: Pick<RunSummary, 'branch' | 'pullRequestId'>,
): string | undefined => (isPullRequestRun(run) ? undefined : run.branch || undefined);

/** The queue form for "Run again": same pipeline, branch and inputs, with a note when the branch cannot be reused. */
export function rerunPrefill(
  run: Pick<
    RunDetail,
    'pipeline' | 'branch' | 'pullRequestId' | 'parameters' | 'templateParameters'
  >,
): QueuePrefill {
  return {
    definitionId: run.pipeline.id,
    branch: rerunBranch(run),
    parameters: run.templateParameters,
    variables: run.parameters,
    notice: isPullRequestRun(run)
      ? 'This run built a pull request, which cannot be queued again directly. The default branch is selected instead.'
      : undefined,
  };
}

export const shortSha = (sha: string | undefined, length = 7): string =>
  sha?.slice(0, length) ?? '';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Worth polling for: queued or running, and recent. An old run stuck in "queued" would otherwise keep a list
 * refreshing forever without ever changing.
 */
export function isLiveRun(
  run: Pick<RunSummary, 'status' | 'queueTime' | 'startTime'>,
  now = Date.now(),
): boolean {
  if (!isActiveStatus(run.status)) return false;
  const since = toMs(run.startTime ?? run.queueTime);
  return since === undefined || now - since < DAY_MS;
}

/** First line of a commit message, which is all a phone row has room for. */
export const firstLine = (message: string | undefined): string =>
  message?.split(/\r?\n/, 1)[0]?.trim() ?? '';

const toMs = (value: string | undefined): number | undefined => {
  if (!value) return undefined;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : undefined;
};

/** Moment the run started doing work, falling back to when it was queued. */
export const runStartedAt = (
  run: Pick<RunSummary, 'startTime' | 'queueTime'>,
): string | undefined => run.startTime ?? run.queueTime;

/**
 * How long the run has been going. Finished runs use the server's duration; active runs tick against
 * `now`; a run that has not started yet has no elapsed time.
 */
export function elapsedMs(
  run: Pick<RunSummary, 'status' | 'startTime' | 'durationMs'>,
  now: number,
): number | undefined {
  if (!isActiveStatus(run.status)) return run.durationMs;
  const start = toMs(run.startTime);
  return start === undefined ? undefined : Math.max(0, now - start);
}

/** Time spent waiting in the queue, for runs that have not started. */
export function queuedForMs(
  run: Pick<RunSummary, 'status' | 'queueTime'>,
  now: number,
): number | undefined {
  if (run.status !== 'queued') return undefined;
  const queued = toMs(run.queueTime);
  return queued === undefined ? undefined : Math.max(0, now - queued);
}

/** "4m 05s" for a run with a duration, "Waiting 2m 10s" for a queued one, nothing when there is nothing to say. */
export function durationText(
  run: Pick<RunSummary, 'status' | 'startTime' | 'queueTime' | 'durationMs'>,
  now: number,
): string | undefined {
  const waiting = queuedForMs(run, now);
  if (waiting !== undefined) return `Waiting ${formatDuration(waiting)}`;
  const elapsed = elapsedMs(run, now);
  return elapsed === undefined ? undefined : formatDuration(elapsed);
}

export interface ValidationNotice {
  tone: 'danger' | 'warning';
  message: string;
}

/** Problems found while validating the pipeline definition. Passing checks are not worth a notice. */
export function validationNotices(
  results: readonly { result: string; message: string }[] | undefined,
): ValidationNotice[] {
  return (results ?? [])
    .filter((r) => r.message.trim() !== '' && r.result.toLowerCase() !== 'ok')
    .map((r) => ({
      tone: r.result.toLowerCase() === 'error' ? 'danger' : 'warning',
      message: r.message.trim(),
    }));
}

/** Plain-language message for a failed request, including the server's advice when it has any. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError)
    return error.hint ? `${error.message} ${error.hint}` : error.message;
  return error instanceof Error ? error.message : 'Something went wrong.';
}
