import type { RunDetail, RunSummary } from '@pocket/shared';
import type { WebLinks } from '../../../core/http/web-links';
import { isRealDate, mapIdentity, shortRefName } from '../../../core/mapping';
import type { RawBuild } from '../raw-types';
import { mapRunReason, mapRunStatus } from './status';

const PULL_BRANCH = /^refs\/pull\/(\d+)\//;

/** "refs/heads/main" → "main"; "refs/pull/12/merge" → "PR 12". */
export function branchLabel(sourceBranch: string | undefined): {
  branch: string;
  pullRequestId?: number;
} {
  const pull = PULL_BRANCH.exec(sourceBranch ?? '');
  if (pull) return { branch: `PR ${pull[1]}`, pullRequestId: Number(pull[1]) };
  return { branch: shortRefName(sourceBranch) };
}

/** Milliseconds between two timestamps, or undefined when either is missing or a placeholder date. */
export const durationBetween = (
  start?: string | null,
  finish?: string | null,
): number | undefined => {
  if (!isRealDate(start) || !isRealDate(finish)) return undefined;
  const ms = new Date(finish).getTime() - new Date(start).getTime();
  return Number.isFinite(ms) && ms >= 0 ? ms : undefined;
};

const numberOrUndefined = (value: string | undefined): number | undefined => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

export function mapRun(raw: RawBuild, project: string, links: WebLinks): RunSummary {
  const { branch, pullRequestId } = branchLabel(raw.sourceBranch);
  const status = mapRunStatus(raw.status, raw.result);
  const finished = status !== 'queued' && status !== 'running' && status !== 'canceling';
  return {
    id: raw.id,
    buildNumber: raw.buildNumber,
    pipeline: {
      id: raw.definition?.id ?? 0,
      name: raw.definition?.name ?? 'Unknown pipeline',
      folder: raw.definition?.path ?? '\\',
    },
    status,
    reason: mapRunReason(raw.reason),
    branch,
    sourceVersion: raw.sourceVersion,
    requestedFor: mapIdentity(raw.requestedFor),
    queueTime: raw.queueTime,
    startTime: raw.startTime,
    finishTime: raw.finishTime,
    durationMs: finished ? durationBetween(raw.startTime, raw.finishTime) : undefined,
    pullRequestId: pullRequestId ?? numberOrUndefined(raw.triggerInfo?.['pr.number']),
    tags: (raw.tags ?? []).filter((tag) => tag.replace(/[,\s]/g, '') !== ''),
    webUrl: links.run(project, raw.id),
  };
}

function parseVariables(json: string | undefined): Record<string, string> {
  if (!json) return {};
  try {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return Object.fromEntries(Object.entries(parsed).map(([key, value]) => [key, String(value)]));
  } catch {
    return {};
  }
}

export function mapRunDetail(raw: RawBuild, project: string, links: WebLinks): RunDetail {
  const summary = mapRun(raw, project, links);
  const repo =
    raw.repository?.id && raw.repository.name
      ? { id: raw.repository.id, name: raw.repository.name }
      : undefined;
  return {
    ...summary,
    repo,
    triggerMessage: raw.triggerInfo?.['ci.message'],
    poolName: raw.queue?.pool?.name,
    parameters: parseVariables(raw.parameters),
    templateParameters: raw.templateParameters ?? {},
    validationResults: (raw.validationResults ?? []).map(({ result, message }) => ({
      result,
      message,
    })),
    canCancel: summary.status === 'queued' || summary.status === 'running',
  };
}
