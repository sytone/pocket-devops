import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BuildArtifact } from '@pocket/shared';
import { ArtifactCard } from './ArtifactCard';
import { startDownload } from './startDownload';

vi.mock('./startDownload', () => ({ startDownload: vi.fn() }));

const artifact = (overrides: Partial<BuildArtifact> = {}): BuildArtifact => ({
  id: 1,
  name: 'drop',
  kind: 'Container',
  sizeBytes: 5 * 1024 * 1024,
  downloadable: true,
  ...overrides,
});

beforeEach(() => vi.mocked(startDownload).mockClear());

describe('ArtifactCard', () => {
  it('downloads a small artifact straight away', async () => {
    render(<ArtifactCard runId={9} artifact={artifact()} />);
    expect(screen.getByText('5.0 MB')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Download' }));

    expect(startDownload).toHaveBeenCalledWith('/api/runs/9/artifacts/drop/download');
  });

  it('asks first when the artifact is huge, and only downloads once confirmed', async () => {
    const huge = 58 * 1024 ** 3;
    render(<ArtifactCard runId={9} artifact={artifact({ sizeBytes: huge })} />);
    expect(screen.getByText('Large')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(startDownload).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /large artifact/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Download 58/ }));
    expect(startDownload).toHaveBeenCalledTimes(1);
  });

  it('treats an unknown size as a reason to ask', async () => {
    render(<ArtifactCard runId={9} artifact={artifact({ sizeBytes: undefined })} />);
    expect(screen.getByText('Unknown size')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Download' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(startDownload).not.toHaveBeenCalled();
  });

  it('explains why a file share artifact cannot be downloaded', () => {
    render(
      <ArtifactCard runId={9} artifact={artifact({ kind: 'FilePath', downloadable: false })} />,
    );
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
    expect(screen.getByText(/file share/i, { selector: 'p' })).toBeInTheDocument();
  });
});
