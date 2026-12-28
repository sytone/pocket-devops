import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { FileChange } from '@pocket/shared';
import { ChangedFiles } from './ChangedFiles';

const change = (path: string, changeType: FileChange['changeType'] = 'edit'): FileChange => ({
  path,
  changeType,
  isFolder: false,
});

function renderFiles(changes: FileChange[], truncated = false) {
  return render(
    <MemoryRouter>
      <ChangedFiles
        changes={changes}
        truncated={truncated}
        fileHref={(c) => `/code/repos/r/file?path=${encodeURIComponent(c.path)}`}
        renderDiff={(c, onLoaded) => (
          <button type="button" onClick={() => onLoaded({ additions: 3, deletions: 1 } as never)}>
            Diff of {c.path}
          </button>
        )}
      />
    </MemoryRouter>,
  );
}

describe('ChangedFiles', () => {
  it('opens a file to show its diff and keeps the other files closed', async () => {
    const user = userEvent.setup();
    renderFiles([change('/src/a.ts'), change('/src/b.ts', 'add')]);

    expect(screen.queryByText(/Diff of/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /a\.ts/ }));

    expect(screen.getByText('Diff of /src/a.ts')).toBeInTheDocument();
    expect(screen.queryByText('Diff of /src/b.ts')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open the file at this version/ })).toHaveAttribute(
      'href',
      '/code/repos/r/file?path=%2Fsrc%2Fa.ts',
    );
  });

  it('opens a lone changed file straight away and shows its line counts once the diff is known', async () => {
    const user = userEvent.setup();
    renderFiles([change('/only.ts')]);

    await user.click(screen.getByText('Diff of /only.ts'));
    expect(screen.getByLabelText('3 lines added, 1 removed')).toBeInTheDocument();
  });

  it('does not link to a file that no longer exists at that version', async () => {
    const user = userEvent.setup();
    renderFiles([change('/gone.ts', 'delete'), change('/kept.ts')]);

    await user.click(screen.getByRole('button', { name: /gone\.ts/ }));
    expect(
      screen.queryByRole('link', { name: /Open the file at this version/ }),
    ).not.toBeInTheDocument();
  });

  it('warns when the server only listed part of a very large change', () => {
    renderFiles([change('/a.ts'), change('/b.ts')], true);
    expect(screen.getByText(/more files than can be listed/)).toBeInTheDocument();
  });
});
