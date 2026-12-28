import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RepoSummary } from '@pocket/shared';
import * as apiClient from '@/api/client';
import { RepoList } from './RepoList';

vi.mock('@/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof apiClient>();
  return { ...actual, api: { ...actual.api, get: vi.fn() } };
});

const repo = (overrides: Partial<RepoSummary>): RepoSummary => ({
  id: crypto.randomUUID(),
  name: 'repo',
  isDisabled: false,
  isFork: false,
  webUrl: 'https://dev.azure.com/contoso/FabrikamWeb/_git/repo',
  ...overrides,
});

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RepoList />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RepoList', () => {
  beforeEach(() => {
    vi.mocked(apiClient.api.get).mockResolvedValue([
      repo({ name: 'storefront', defaultBranch: 'main', size: 4_200_000 }),
      repo({ name: 'docs', defaultBranch: 'main', isFork: true }),
      repo({ name: 'legacy', isDisabled: true }),
    ]);
  });

  it('links each repository to its browser by name and flags disabled and forked ones', async () => {
    renderList();

    const link = await screen.findByRole('link', { name: /storefront/ });
    expect(link).toHaveAttribute('href', '/code/repos/storefront');
    expect(screen.getByText('Fork')).toBeInTheDocument();
    expect(screen.getByText('Disabled')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /legacy/ })).not.toBeInTheDocument();
  });

  it('filters by name and offers a way back when nothing matches', async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findByRole('link', { name: /storefront/ });

    await user.type(screen.getByRole('searchbox', { name: 'Search repositories' }), 'docs');
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: /storefront/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: /docs/ })).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search repositories' }), 'zzz');
    await user.click(await screen.findByRole('button', { name: 'Show all repositories' }));
    expect(await screen.findByRole('link', { name: /storefront/ })).toBeInTheDocument();
  });

  it('shows an error with a retry when the list cannot be loaded', async () => {
    vi.mocked(apiClient.api.get).mockRejectedValueOnce(new Error('Gateway unreachable'));
    renderList();
    expect(await screen.findByText(/Gateway unreachable/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again|retry/i })).toBeInTheDocument();
  });
});
