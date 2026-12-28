import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WorkItemPage from '../pages/WorkItemPage';
import { renderWithProviders } from '../renderWithProviders';
import { BUG_TYPE, TASK_TYPE, detail, person, relation, summary } from '../testing';

interface Call {
  method: string;
  path: string;
  body?: unknown;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const ITEM = detail({
  id: 101,
  type: 'Bug',
  state: 'Active',
  title: 'Fix the checkout export',
  priority: 2,
  assignedTo: person('Ada Lovelace'),
  tags: ['checkout'],
  description: '<div>Exports fail on the first of the month.</div>',
  commentCount: 2,
  relations: [
    relation({
      kind: 'parent',
      label: 'Parent',
      workItem: summary({ id: 7, title: 'Checkout epic', type: 'Epic', state: 'Active' }),
    }),
  ],
});

/** A small gateway for the detail screen: serves the item and the type catalogue, records writes. */
function stubGateway(
  patch: (body: unknown) => Response = () => json({ ...ITEM, state: 'Resolved' }),
) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const path = String(input).split('?')[0] ?? '';
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path, body });
      if (method === 'PATCH' && path === '/api/workitems/101') return patch(body);
      if (path === '/api/workitems/101') return json(ITEM);
      if (path === '/api/workitems/999')
        return json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }, 404);
      if (path === '/api/workitems/meta/types') return json([BUG_TYPE, TASK_TYPE]);
      return json([]);
    }),
  );
  return calls;
}

const open = (id: string) =>
  renderWithProviders(<WorkItemPage />, { url: `/work/${id}`, path: '/work/:id' });

describe('WorkItemPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the item with its type, id, state, fields and description', async () => {
    stubGateway();
    open('101');

    expect(
      await screen.findByRole('heading', { name: 'Fix the checkout export' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /State Active/ })).toBeInTheDocument();
    expect(screen.getByText('Exports fail on the first of the month.')).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Discussion/ })).toHaveTextContent('2');
  });

  it('moves the item to another state with a single PATCH', async () => {
    const calls = stubGateway();
    const user = userEvent.setup();
    open('101');

    await user.click(await screen.findByRole('button', { name: /State Active/ }));
    const list = await screen.findByRole('listbox', { name: 'Change state' });
    await user.click(within(list).getByRole('option', { name: /Resolved/ }));

    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patches = calls.filter((call) => call.method === 'PATCH');
    expect(patches).toHaveLength(1);
    expect(patches[0]?.path).toBe('/api/workitems/101');
    expect(patches[0]?.body).toEqual({ state: 'Resolved' });
  });

  it('puts the state back and explains the failure when the server refuses', async () => {
    stubGateway(() =>
      json(
        {
          error: {
            code: 'RULE',
            message: 'State change not allowed.',
            hint: 'Fill in the required fields.',
          },
        },
        400,
      ),
    );
    const user = userEvent.setup();
    open('101');

    await user.click(await screen.findByRole('button', { name: /State Active/ }));
    const list = await screen.findByRole('listbox', { name: 'Change state' });
    await user.click(within(list).getByRole('option', { name: /Closed/ }));

    expect(await screen.findByText(/State change not allowed\./)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /State Active/ })).toBeInTheDocument(),
    );
  });

  it('says so when the work item does not exist or the address is not a number', async () => {
    stubGateway();
    const first = open('999');
    expect(await screen.findByText('Work item not found')).toBeInTheDocument();
    first.unmount();

    open('abc');
    expect(await screen.findByText('That is not a valid work item number.')).toBeInTheDocument();
  });
});
