import type { RunReason, RunStatus } from '@pocket/shared';

/** Collapses ADO's status + result pair into one value the UI can colour. */
export function mapRunStatus(status?: string, result?: string | null): RunStatus {
  switch (status) {
    case 'notStarted':
    case 'postponed':
      return 'queued';
    case 'inProgress':
      return 'running';
    case 'cancelling':
      return 'canceling';
    case 'completed':
      return mapResult(result) ?? 'unknown';
    default:
      return 'unknown';
  }
}

/** The outcome of something that finished; undefined while it has none. */
export function mapResult(result?: string | null): RunStatus | undefined {
  switch (result) {
    case 'succeeded':
      return 'succeeded';
    case 'partiallySucceeded':
    case 'succeededWithIssues':
      return 'partiallySucceeded';
    case 'failed':
      return 'failed';
    case 'canceled':
    case 'abandoned':
      return 'canceled';
    default:
      return undefined;
  }
}

export function mapRunReason(reason?: string): RunReason {
  switch (reason) {
    case 'manual':
      return 'manual';
    case 'individualCI':
    case 'batchedCI':
      return 'ci';
    case 'pullRequest':
      return 'pullRequest';
    case 'schedule':
    case 'scheduleForced':
      return 'schedule';
    case 'buildCompletion':
    case 'resourceTrigger':
      return 'resourceTrigger';
    default:
      return 'other';
  }
}

/** Query value for the `reasonFilter` parameter. */
export const REASON_FILTER: Record<'manual' | 'ci' | 'pullRequest' | 'schedule', string> = {
  manual: 'manual',
  ci: 'individualCI,batchedCI',
  pullRequest: 'pullRequest',
  schedule: 'schedule',
};
