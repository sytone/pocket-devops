import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DirectoryPerson } from '@pocket/shared';
import { storageKey } from '@/lib/storage';
import { renderWithProviders } from '../renderWithProviders';
import { person } from '../testing';
import { AssigneePicker } from './AssigneeEditor';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const me = person('Avery Me', 'avery@contoso.com');
const teamDee = person('Dee (team)', 'dee.ado@contoso.com');

const dir = (
  id: string,
  name: string,
  managerId: string | undefined,
  depth: number,
  extra = {},
): DirectoryPerson => ({
  id,
  displayName: name,
  address: `${name.split(' ')[0]!.toLowerCase()}@contoso.com`,
  ...(managerId ? { managerId } : {}),
  depth,
  ...extra,
});

/** Avery (me) -> Bo Lead -> Sam Deep ; Avery -> Dee (also on the team, under another address). */
const TREE = [
  dir('a', 'Avery Me', undefined, 0),
  dir('b', 'Bo Lead', 'a', 1),
  dir('s', 'Sam Deep', 'b', 2),
  dir('d', 'Dee Directory', 'a', 1, {
    address: 'dee@contoso.com',
    otherAddress: 'dee.ado@contoso.com',
  }),
];

function stub(options: { root?: string; reports?: () => Response } = {}) {
  const posts: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const path = String(input).split('?')[0];
      if (path === '/api/me') return json(me);
      if (path === '/api/project') return json({ defaultTeam: { id: 'team-1' } });
      if (path === '/api/teams/team-1/members') return json([teamDee]);
      if (path === '/api/directory') return json({ defaultRoot: options.root ?? 'me' });
      if (path === '/api/directory/reports' && init?.method === 'POST') {
        posts.push(JSON.parse(String(init.body)));
        return (
          options.reports?.() ??
          json({
            people: TREE,
            unavailableBranches: 0,
            truncated: false,
            withoutAddress: 0,
            loadedAt: '',
          })
        );
      }
      return json([]);
    }),
  );
  return posts;
}

function open(onSelect = vi.fn()) {
  renderWithProviders(<AssigneePicker open onSelect={onSelect} onClose={vi.fn()} />);
  return onSelect;
}

const listbox = () => screen.getByRole('listbox', { name: 'Assign to' });

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('AssigneePicker with the org chart', () => {
  it('finds an indirect report in a collapsed branch and assigns their address, reading the directory once', async () => {
    const posts = stub();
    const onSelect = open();
    expect(await within(listbox()).findByRole('option', { name: /Bo Lead/ })).toBeInTheDocument();
    expect(within(listbox()).queryByRole('option', { name: /Sam Deep/ })).not.toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox'), 'sam');
    const sam = await within(listbox()).findByRole('option', { name: /Sam Deep/ });
    expect(sam).toHaveTextContent('sam@contoso.com · reports to Bo Lead');
    await userEvent.click(sam);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ uniqueName: 'sam@contoso.com' }),
    );
    expect(posts).toEqual([{ root: 'me' }]);
  });

  it('browses the hierarchy by expanding a manager', async () => {
    stub();
    open();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Show the 1 person under Bo Lead' }),
    );
    expect(within(listbox()).getByRole('option', { name: /Sam Deep/ })).toBeInTheDocument();
  });

  it('offers a team member found in the directory once, with the address Azure DevOps knows', async () => {
    stub();
    const onSelect = open();
    await within(listbox()).findByRole('option', { name: /Bo Lead/ });
    await userEvent.type(screen.getByRole('searchbox'), 'dee@contoso.com');
    await waitFor(() =>
      expect(within(listbox()).getAllByRole('option', { name: /Dee/ })).toHaveLength(1),
    );
    expect(
      within(listbox()).queryByRole('option', { name: /Assign to dee@/ }),
    ).not.toBeInTheDocument();
    await userEvent.click(within(listbox()).getByRole('option', { name: /Dee/ }));
    expect(onSelect).toHaveBeenCalledWith(teamDee);
  });

  it('keeps the team and typed addresses working when the directory fails, and says so', async () => {
    stub({
      reports: () =>
        json(
          { error: { code: 'DIRECTORY_UNAVAILABLE', message: 'Microsoft Graph answered 503.' } },
          502,
        ),
    });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Org chart unavailable: Microsoft Graph answered 503.',
    );
    expect(within(listbox()).getByRole('option', { name: /Dee \(team\)/ })).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox'), 'new.person@contoso.com');
    expect(
      await within(listbox()).findByRole('option', { name: /Assign to new.person@contoso.com/ }),
    ).toBeInTheDocument();
  });

  it('says when the chart may be incomplete', async () => {
    stub({
      reports: () =>
        json({
          people: TREE,
          unavailableBranches: 1,
          truncated: false,
          withoutAddress: 0,
          loadedAt: '',
        }),
    });
    open();
    expect(
      await screen.findByText(/may be incomplete: 1 team could not be read/),
    ).toBeInTheDocument();
  });

  it('does not read the directory when the org chart is off for this account', async () => {
    const posts = stub({ root: 'me' });
    localStorage.setItem(
      storageKey(`directory.root.${encodeURIComponent(me.id)}`, { organization: 'contoso' }),
      'off',
    );
    open();
    expect(
      await within(listbox()).findByRole('option', { name: /Dee \(team\)/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Org chart')).not.toBeInTheDocument();
    expect(posts).toEqual([]);
  });
});
