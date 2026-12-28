import type { PipelineSummary } from '@pocket/shared';

/** Client-side search with the same rule as the server: the needle may appear anywhere in "folder\name". */
export function filterPipelines(
  pipelines: readonly PipelineSummary[],
  query: string,
): PipelineSummary[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...pipelines];
  return pipelines.filter((p) => `${p.folder}\\${p.name}`.toLowerCase().includes(needle));
}

/** "\\Core\\Storefront" → "Core › Storefront". The root folder has no label. */
export function folderLabel(folder: string): string {
  return folder.split('\\').filter(Boolean).join(' › ');
}

export const queueStatusLabel = (status: PipelineSummary['queueStatus']): string | undefined =>
  status === 'enabled' ? undefined : status === 'paused' ? 'Paused' : 'Disabled';

/** Why a pipeline cannot be queued. Only a disabled pipeline refuses new runs. */
export const blockedReason = (
  pipeline: Pick<PipelineSummary, 'queueStatus'>,
): string | undefined =>
  pipeline.queueStatus === 'disabled'
    ? 'This pipeline is disabled, so it cannot be run.'
    : undefined;

/** A paused pipeline accepts runs but holds them in the queue. */
export const pausedNotice = (pipeline: Pick<PipelineSummary, 'queueStatus'>): string | undefined =>
  pipeline.queueStatus === 'paused'
    ? 'This pipeline is paused. A new run will wait in the queue until it is resumed.'
    : undefined;
