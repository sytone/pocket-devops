import type { BuildArtifact } from '@pocket/shared';
import { withProjectScope } from '@/api/client';
import { formatBytes } from '@/lib/format';

/** Anything bigger than this (or of unknown size) asks before downloading. */
export const LARGE_ARTIFACT_BYTES = 100 * 1024 * 1024;

export type DownloadWarning = 'large' | 'unknown';

/** Why a download needs an explicit confirmation, if it does. */
export function downloadWarning(
  artifact: Pick<BuildArtifact, 'sizeBytes'>,
): DownloadWarning | undefined {
  if (artifact.sizeBytes === undefined) return 'unknown';
  return artifact.sizeBytes > LARGE_ARTIFACT_BYTES ? 'large' : undefined;
}

export function warningCopy(artifact: Pick<BuildArtifact, 'sizeBytes'>): string {
  return downloadWarning(artifact) === 'unknown'
    ? 'The size of this artifact is unknown. It could be very large and use a lot of mobile data.'
    : `This artifact is ${formatBytes(artifact.sizeBytes)}. Downloading it can take a long time and use a lot of mobile data.`;
}

export const artifactDownloadUrl = (runId: number, name: string): string =>
  withProjectScope(`/api/runs/${runId}/artifacts/${encodeURIComponent(name)}/download`);

const KIND_LABELS: Record<string, string> = {
  Container: 'Build artifact',
  PipelineArtifact: 'Pipeline artifact',
  FilePath: 'File share',
  GitHub: 'GitHub release',
  VersionControl: 'Source control',
};

export const artifactKindLabel = (kind: string): string =>
  KIND_LABELS[kind] ?? (kind || 'Artifact');

/** Explains why a kind cannot be fetched through the gateway. */
export function notDownloadableReason(kind: string): string {
  switch (kind) {
    case 'FilePath':
      return 'Published to a file share, so it cannot be downloaded here.';
    case 'GitHub':
    case 'VersionControl':
      return 'Stored in source control, so there is no file to download.';
    default:
      return 'This kind of artifact cannot be downloaded through Pocket DevOps.';
  }
}
