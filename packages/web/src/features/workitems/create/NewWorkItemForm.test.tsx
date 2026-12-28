import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NewWorkItemPage from '../pages/NewWorkItemPage';
import { renderWithProviders } from '../renderWithProviders';
import { BUG_TYPE, TASK_TYPE, detail, person } from '../testing';

interface Call {
  method: string;
  path: string;
  body?: unknown;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** A tiny gateway: answers the reads the form makes and records every call. */
function stubGateway(onCreate: () => Response) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const path = String(input).split('?')[0] ?? '';
      const method = init?.method ?? 'GET';
      calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (method === 'POST' && path === '/api/workitems') return onCreate();
      if (path === '/api/workitems/meta/types') return json([BUG_TYPE, TASK_TYPE]);
      if (path === '/api/me') return json(person('Me', 'me@contoso.com'));
      if (path === '/api/project') return json({ defaultTeam: { id: 'team-1' } });
      if (path === '/api/teams/team-1/iterations') {
        return json([
          { id: 'it-1', name: 'Sprint 1', path: 'FabrikamWeb\\Sprint 1', timeFrame: 'current' },
        ]);
      }
      return json([]);
    }),
  );
  return calls;
}

describe('NewWorkItemPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts on Task and asks for a title before creating anything', async () => {
    const calls = stubGateway(() => json(detail()));
    const user = userEvent.setup();
    renderWithProviders(<NewWorkItemPage />, { url: '/work/new', path: '/work/new' });

    const create = await screen.findByRole('button', { name: 'Create Task' });
    await user.click(create);

    expect(await screen.findByText('Enter a title.')).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('honours ?type= and creates the item with the defaults, then opens it', async () => {
    const calls = stubGateway(() => json(detail({ id: 555, type: 'Bug' }), 201));
    const user = userEvent.setup();
    renderWithProviders(<NewWorkItemPage />, { url: '/work/new?type=Bug', path: '/work/new' });

    await user.type(await screen.findByLabelText(/Title/), '  Export fails  ');
    const create = await screen.findByRole('button', { name: 'Create Bug' });
    // The default assignee and iteration arrive with the current user and team; wait for them.
    await waitFor(() =>
      expect(calls.some((call) => call.path === '/api/teams/team-1/iterations')).toBe(true),
    );
    await waitFor(() => expect(calls.some((call) => call.path === '/api/me')).toBe(true));
    await user.click(create);

    await waitFor(() => expect(screen.getByTestId('elsewhere')).toBeInTheDocument());
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.path).toBe('/api/workitems');
    expect(post?.body).toMatchObject({
      type: 'Bug',
      title: 'Export fails',
      assignedTo: 'me@contoso.com',
      iterationPath: 'FabrikamWeb\\Sprint 1',
    });
    expect(post?.body).not.toHaveProperty('parentId');
  });

  it('keeps the form and shows the server message when creating fails', async () => {
    stubGateway(() =>
      json(
        {
          error: { code: 'INVALID', message: 'Area path is invalid.', hint: 'Pick another area.' },
        },
        400,
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<NewWorkItemPage />, { url: '/work/new', path: '/work/new' });

    await user.type(await screen.findByLabelText(/Title/), 'Something');
    await user.click(await screen.findByRole('button', { name: 'Create Task' }));

    expect(await screen.findByText(/Area path is invalid\./)).toBeInTheDocument();
    expect(screen.queryByTestId('elsewhere')).toBeNull();
    expect(screen.getByLabelText(/Title/)).toHaveValue('Something');
  });
});
