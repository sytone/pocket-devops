import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, useParams } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/api/client';
import { ProjectProvider, useProject } from '@/app/ProjectProvider';
import { ToastProvider } from '@/ui';
import { prKeys, usePolicies, usePullRequest, useThreads } from '../api';
import { makeDetail } from '../testing';
import { OverviewTab } from './OverviewTab';

function Overview() {
  const id = Number(useParams().id);
  const { setProject } = useProject();
  const detail = usePullRequest(id);
  const policies = usePolicies(id, false);
  const threads = useThreads(id, false);
  return (
    <>
      <button onClick={() => setProject('Other')}>Switch project</button>
      {detail.data && (
        <OverviewTab pr={detail.data} policies={policies} threads={threads} onOpenTab={vi.fn()} />
      )}
    </>
  );
}

function setup(pr = makeDetail()) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(prKeys.detail(pr.id), pr);
  client.setQueryData(prKeys.lists, []);
  client.setQueryData(prKeys.threads(pr.id), []);
  const patch = vi.spyOn(api, 'patch').mockRejectedValue(new Error('Unexpected write'));
  vi.spyOn(api, 'get').mockRejectedValue(new Error('Unexpected read'));
  const router = createMemoryRouter([{ path: '/code/pr/:id', element: <Overview /> }], {
    initialEntries: [`/code/pr/${pr.id}`],
  });
  render(
    <ProjectProvider organization="example" defaultProject="Web">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </ProjectProvider>,
  );
  return { user: userEvent.setup(), client, patch, router };
}

const button = (name: string) => screen.getByRole('button', { name });
const field = () => screen.getByRole('textbox', { name: 'Description (Markdown)' });
const change = (value: string) => fireEvent.change(field(), { target: { value } });

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Overview description', () => {
  it('edits full draft PR Markdown, preserving mixed endings, whitespace and hidden metadata', async () => {
    const description = `    code  \r\n${'a'.repeat(500)}\n<!-- metadata -->\r\n`;
    const pr = makeDetail({ description, isDraft: true });
    const { user, client, patch } = setup(pr);
    const saved = description.replace('code', 'changed');
    patch.mockResolvedValueOnce({ description: saved });
    await user.click(button('Edit description'));
    const normalized = description.replaceAll('\r\n', '\n');
    expect(field()).toHaveValue(normalized);
    expect(button('Save')).toBeDisabled();
    change(normalized.replace('code', 'changed'));
    expect(screen.getByText(`${saved.length} / 4000 characters`)).toBeInTheDocument();
    await user.click(button('Save'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(patch).toHaveBeenCalledExactlyOnceWith('/api/pullrequests/4321/description', {
      description: saved,
      expectedDescription: description,
    });
    expect(client.getQueryData(prKeys.detail(pr.id))).toEqual({ ...pr, description: saved });
    expect(client.getQueryState(prKeys.lists)?.isInvalidated).toBe(true);
    expect(client.getQueryState(prKeys.threads(pr.id))?.isInvalidated).toBe(true);
    expect(await screen.findByText('changed')).toBeInTheDocument();
  });

  it('allows clearing, prevents duplicate submissions and locks dismissal during the request', async () => {
    const { user, patch } = setup(makeDetail({ description: 'Remove this' }));
    let finish!: () => void;
    patch.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ description: '' });
        }),
    );
    await user.click(button('Edit description'));
    await user.clear(field());
    fireEvent.click(button('Save'));
    fireEvent.click(button('Save'));
    await waitFor(() => expect(button('Save')).toBeDisabled());
    await user.keyboard('{Escape}');
    expect(field()).toHaveAttribute('readonly');
    expect(button('Cancel')).toBeDisabled();
    expect(patch).toHaveBeenCalledExactlyOnceWith('/api/pullrequests/4321/description', {
      description: '',
      expectedDescription: 'Remove this',
    });
    finish();
    expect(await screen.findByText('No description.')).toBeInTheDocument();
    expect(button('Add description')).toBeEnabled();
  });

  it('adds multiline Markdown, rendering the preview only when expanded', async () => {
    const { user, patch } = setup();
    const description = '**First**\n\nNext';
    patch.mockResolvedValueOnce({ description });
    await user.click(button('Add description'));
    change(description);
    expect(screen.queryByText('First')).toBeNull();
    await user.click(screen.getByText('Preview'));
    expect(await screen.findByText('First')).toBeInTheDocument();
    await user.click(screen.getByText('Preview'));
    await waitFor(() => expect(screen.queryByText('First')).toBeNull());
    await user.click(button('Save'));
    expect(await screen.findByText('First')).toBeInTheDocument();
    expect(patch).toHaveBeenCalledExactlyOnceWith('/api/pullrequests/4321/description', {
      description,
      expectedDescription: '',
    });
  });

  it('does not truncate pasted text and retains the draft on a permission error', async () => {
    const { user, patch } = setup();
    patch.mockRejectedValueOnce(new ApiError(403, 'ADO_FORBIDDEN', 'Permission denied.'));
    await user.click(button('Add description'));
    change('x'.repeat(4001));
    expect(field()).toHaveValue('x'.repeat(4001));
    expect(screen.getByRole('alert')).toHaveTextContent('4001 / 4000');
    expect(button('Save')).toBeDisabled();
    change('x'.repeat(4000));
    await user.click(button('Save'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied.');
    expect(field()).toHaveValue('x'.repeat(4000));
    expect(button('Save')).toBeEnabled();
    await user.click(button('Cancel'));
    await user.click(button('Discard'));
    await user.click(button('Add description'));
    expect(field()).toHaveValue('');
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it('keeps a stale draft available to copy without overwriting a background refresh', async () => {
    const pr = makeDetail({ description: 'Old' });
    const { user, client, patch } = setup(pr);
    await user.click(button('Edit description'));
    change('Mine');
    act(() => client.setQueryData(prKeys.detail(pr.id), { ...pr, description: 'Theirs' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/changed/);
    expect(field()).toHaveValue('Mine');
    expect(button('Save')).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.click(button('Keep editing'));
    expect(field()).toHaveValue('Mine');
    await user.click(button('Close'));
    await user.click(button('Discard'));
    await user.click(button('Edit description'));
    expect(field()).toHaveValue('Theirs');
    expect(patch).not.toHaveBeenCalled();
  });

  it('guards navigation and does not reuse an editor across PRs or projects', async () => {
    const { user, client, router, patch } = setup();
    client.setQueryData(prKeys.detail(2), makeDetail({ id: 2, description: 'Second' }));
    await user.click(button('Add description'));
    change('Mine');
    await act(() => router.navigate('/code/pr/2'));
    expect(field()).toHaveValue('Mine');
    await user.click(button('Discard'));
    await user.click(await screen.findByRole('button', { name: 'Edit description' }));
    expect(field()).toHaveValue('Second');
    change('Draft for second');
    await user.click(button('Switch project'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(patch).not.toHaveBeenCalled();
  });

  it.each(['abandoned', 'completed'] as const)('does not offer editing on %s PRs', (status) => {
    setup(makeDetail({ status, description: 'Closed' }));
    expect(screen.queryByRole('button', { name: /description/i })).toBeNull();
  });
});
