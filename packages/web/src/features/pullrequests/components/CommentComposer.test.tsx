import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi } from '../../pipelines/testHarness';
import { makeComment, renderWithApp } from '../testing';
import { CommentComposer } from './CommentComposer';
import { CommentItem } from './CommentItem';

const HELPER = { alias: 'helper', id: '11111111-2222-3333-4444-55555555AAAA' };

afterEach(() => vi.unstubAllGlobals());

describe('mentions while composing a comment', () => {
  it('shows which aliases will be sent as mentions, and sends the text exactly as typed', async () => {
    mockApi({ '/api/mentions': [HELPER] });
    const onSubmit = vi.fn(async () => {});
    renderWithApp(<CommentComposer label="Reply" onSubmit={onSubmit} />);
    const box = screen.getByRole('textbox', { name: 'Reply' });

    await userEvent.type(box, 'mail me@helper.example or `@helper`');
    await waitFor(() => expect(screen.queryByText('Mentioning')).not.toBeInTheDocument());

    await userEvent.type(box, ' then @Helper, @someone and @HELPER');
    const strip = (await screen.findByText('Mentioning')).parentElement!;
    expect(strip).toHaveTextContent('Mentioning@helper');
    expect(strip.querySelectorAll('span')).toHaveLength(2); // "Mentioning" plus one tag, in the configured casing, not one per mention

    await userEvent.click(screen.getByRole('button', { name: 'Comment' }));
    expect(onSubmit).toHaveBeenCalledWith(
      'mail me@helper.example or `@helper` then @Helper, @someone and @HELPER',
    );
  });

  it('previews the trimmed text the server converts, so an indented fence still counts as code', async () => {
    mockApi({ '/api/mentions': [HELPER] });
    renderWithApp(<CommentComposer label="Reply" onSubmit={vi.fn()} />);
    const box = screen.getByRole('textbox', { name: 'Reply' });
    await userEvent.type(box, '    ```{Enter}@helper{Enter}```');
    await waitFor(() => expect(box).toHaveValue('    ```\n@helper\n```'));
    expect(screen.queryByText('Mentioning')).not.toBeInTheDocument();
  });

  it('says so when mention names could not be loaded, instead of looking like plain text', async () => {
    mockApi({}); // /api/mentions fails
    renderWithApp(<CommentComposer label="Reply" onSubmit={vi.fn()} />);
    const box = screen.getByRole('textbox', { name: 'Reply' });
    await userEvent.type(box, 'no names here');
    expect(screen.queryByText(/Couldn't load mention names/)).not.toBeInTheDocument();
    await userEvent.type(box, ' @helper');
    expect(await screen.findByText(/Couldn't load mention names/)).toBeInTheDocument();
    expect(screen.queryByText('Mentioning')).not.toBeInTheDocument();
  });

  it('shows no tags when the organization has no aliases', async () => {
    const mock = mockApi({ '/api/mentions': [] });
    renderWithApp(<CommentComposer label="Reply" onSubmit={vi.fn()} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Reply' }), '@helper');
    await waitFor(() => expect(mock).toHaveBeenCalled());
    expect(screen.queryByText('Mentioning')).not.toBeInTheDocument();
  });
});

describe('mentions in posted comments', () => {
  it('shows a known native mention by its alias and leaves unknown ones untouched', async () => {
    mockApi({ '/api/mentions': [HELPER] });
    renderWithApp(
      <CommentItem
        comment={makeComment({
          content: `@<${HELPER.id.toLowerCase()}>  please update`,
        })}
      />,
    );
    // Markdown is a lazy chunk; its first import can outlast the default wait when the whole suite runs.
    expect(
      await screen.findByText('@helper please update', undefined, { timeout: 10_000 }),
    ).toBeInTheDocument();
  });
});
