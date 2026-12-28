import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeChange, renderWithApp } from '../testing';
import { ChangedFilesTree } from './ChangedFilesTree';

const changes = [
  makeChange('/src/app/main.ts'),
  makeChange('/src/app/util/format.ts', { changeType: 'add' }),
  makeChange('/README.md', { changeType: 'delete' }),
];

const renderTree = (props: Partial<Parameters<typeof ChangedFilesTree>[0]> = {}) => {
  const onOpen = vi.fn();
  renderWithApp(
    <ChangedFilesTree
      changes={changes}
      query=""
      mode="tree"
      threads={new Map()}
      onOpen={onOpen}
      {...props}
    />,
  );
  return onOpen;
};

describe('ChangedFilesTree', () => {
  it('shows folders with file counts and the change of each file in words', () => {
    renderTree();
    expect(screen.getByRole('button', { name: /src\/app/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: 'main.ts, modified' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'format.ts, added' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'README.md, deleted' })).toBeInTheDocument();
  });

  it('collapses a folder to hide what is inside it', async () => {
    const user = userEvent.setup();
    renderTree();
    await user.click(screen.getByRole('button', { name: /src\/app/ }));
    expect(screen.queryByRole('button', { name: 'main.ts, modified' })).toBeNull();
    expect(screen.getByRole('button', { name: 'README.md, deleted' })).toBeInTheDocument();
  });

  it('opens a file with its full path', async () => {
    const user = userEvent.setup();
    const onOpen = renderTree();
    await user.click(screen.getByRole('button', { name: 'format.ts, added' }));
    expect(onOpen).toHaveBeenCalledWith('/src/app/util/format.ts');
  });

  it('flattens to matching files, with their folder shown, while searching', () => {
    renderTree({ query: 'format' });
    expect(screen.getByRole('button', { name: 'format.ts, added' })).toBeInTheDocument();
    expect(screen.getByText('src/app/util')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'main.ts, modified' })).toBeNull();
    expect(screen.queryByRole('button', { name: /src\/app/ })).toBeNull();
  });

  it('badges files that have comment threads', () => {
    renderTree({ threads: new Map([['/readme.md', { active: 1, total: 2 }]]) });
    expect(screen.getByText('2 comment threads')).toBeInTheDocument();
  });
});
