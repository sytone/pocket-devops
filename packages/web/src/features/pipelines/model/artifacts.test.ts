import { describe, expect, it } from 'vitest';
import {
  LARGE_ARTIFACT_BYTES,
  artifactDownloadUrl,
  artifactKindLabel,
  downloadWarning,
  notDownloadableReason,
  warningCopy,
} from './artifacts';

describe('downloadWarning', () => {
  it('asks to confirm large and unknown-size artifacts', () => {
    expect(downloadWarning({ sizeBytes: LARGE_ARTIFACT_BYTES + 1 })).toBe('large');
    expect(downloadWarning({ sizeBytes: undefined })).toBe('unknown');
  });

  it('lets small artifacts download straight away, including exactly 100 MB', () => {
    expect(downloadWarning({ sizeBytes: 25_722 })).toBeUndefined();
    expect(downloadWarning({ sizeBytes: LARGE_ARTIFACT_BYTES })).toBeUndefined();
  });

  it('spells out the size in the warning', () => {
    expect(warningCopy({ sizeBytes: 58 * 1024 ** 3 })).toContain('58.0 GB');
    expect(warningCopy({ sizeBytes: undefined })).toMatch(/unknown/i);
  });
});

describe('artifact labels and urls', () => {
  it('encodes the artifact name in the download url', () => {
    expect(artifactDownloadUrl(12, 'drop sdl/1')).toBe(
      '/api/runs/12/artifacts/drop%20sdl%2F1/download',
    );
  });

  it('names kinds and explains the ones that cannot be downloaded', () => {
    expect(artifactKindLabel('Container')).toBe('Build artifact');
    expect(artifactKindLabel('Weird')).toBe('Weird');
    expect(notDownloadableReason('FilePath')).toMatch(/file share/);
    expect(notDownloadableReason('Other')).toMatch(/cannot be downloaded/);
  });
});
