import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { storageKey } from '@/lib/storage';
import { renderWithProviders } from '@/features/workitems/renderWithProviders';
import { OrgChartSection } from './OrgChartSection';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const ME = { id: 'account-1', displayName: 'Avery', uniqueName: 'avery@contoso.com' };
const keyFor = (account: string) =>
  storageKey(`directory.root.${account}`, { organization: 'contoso' });

function stub(defaultRoot = 'off') {
  const posts: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const path = String(input).split('?')[0];
      if (path === '/api/me') return json(ME);
      if (path === '/api/directory') return json({ defaultRoot });
      if (path === '/api/directory/reports') {
        posts.push(JSON.parse(String(init?.body)));
        return json({
          people: [
            { id: 'l', displayName: 'Lee Lead', address: 'lee@contoso.com', depth: 0 },
            { id: 'x', displayName: 'Xi', address: 'xi@contoso.com', managerId: 'l', depth: 1 },
          ],
          unavailableBranches: 0,
          truncated: true,
          withoutAddress: 0,
          loadedAt: '',
        });
      }
      return json([]);
    }),
  );
  return posts;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('OrgChartSection', () => {
  it('only applies a manager when confirmed, and remembers it for this organization and account', async () => {
    const posts = stub('off');
    renderWithProviders(<OrgChartSection />);
    expect(
      await screen.findByText('Only you, the current assignee and the team are suggested.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'A manager' }));
    await userEvent.type(screen.getByLabelText(/Top manager/), 'Lee@Contoso.com');
    await userEvent.tab(); // leaving the field does not apply a half-typed address
    expect(screen.getByText('Not applied yet. Still using: off.')).toBeInTheDocument();
    expect(posts).toEqual([]);
    expect(localStorage.getItem(keyFor('account-1'))).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(
      await screen.findByText('1 person under Lee Lead (may be incomplete).'),
    ).toBeInTheDocument();
    expect(posts).toEqual([{ root: 'lee@contoso.com' }]);
    expect(localStorage.getItem(keyFor('account-1'))).toBe('lee@contoso.com');
    expect(localStorage.getItem(keyFor('account-2'))).toBeNull();
  });

  it('rejects something that is not an address or id, without changing what is in use', async () => {
    const posts = stub('me');
    renderWithProviders(<OrgChartSection />);
    await screen.findByText(/person under/);
    await userEvent.click(screen.getByRole('radio', { name: 'A manager' }));
    await userEvent.type(screen.getByLabelText(/Top manager/), 'Lee Lead');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText('Enter their email address or Entra object id.')).toBeInTheDocument();
    expect(posts).toEqual([{ root: 'me' }]);
  });

  it('turns off at once and stops reading the directory', async () => {
    const posts = stub('me');
    renderWithProviders(<OrgChartSection />);
    await screen.findByText(/person under/);
    await userEvent.click(screen.getByRole('radio', { name: 'Off' }));
    await waitFor(() => expect(localStorage.getItem(keyFor('account-1'))).toBe('off'));
    expect(
      screen.getByText('Only you, the current assignee and the team are suggested.'),
    ).toBeInTheDocument();
    expect(posts).toHaveLength(1);
  });
});
