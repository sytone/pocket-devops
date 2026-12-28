import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '@/api/client';
import { ToastProvider } from '@/ui';
import { ConnectionSection } from '../settings/components/ConnectionSection';
import { wiKeys } from './api';
import { useCreateWorkItem, useUpdateWorkItem } from './mutations';
import { renderWithProviders, testQueryClient } from './renderWithProviders';
import { detail } from './testing';

vi.mock('@/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof apiClient>();
  return {
    ...actual,
    api: { ...actual.api, get: vi.fn(), post: vi.fn(), patch: vi.fn() },
  };
});

const api = vi.mocked(apiClient.api);

function hookSetup() {
  const client = testQueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
  const tagInvalidations = () =>
    invalidate.mock.calls.filter(([filters]) => filters?.queryKey === wiKeys.allTags).length;
  return { wrapper, tagInvalidations };
}

beforeEach(() => vi.clearAllMocks());

describe('tag suggestions after saves', () => {
  it('are refetched after a saved tag edit, and left alone by other edits', async () => {
    api.patch.mockResolvedValue(detail());
    const { wrapper, tagInvalidations } = hookSetup();
    const { result } = renderHook(() => useUpdateWorkItem(7), { wrapper });

    await act(() => result.current.mutateAsync({ update: { title: 'New title' } }));
    expect(tagInvalidations()).toBe(0);
    await act(() => result.current.mutateAsync({ update: { tags: ['release'] } }));
    expect(tagInvalidations()).toBe(1);
  });

  it('are refetched after creating a tagged work item', async () => {
    api.post.mockResolvedValue(detail());
    const { wrapper, tagInvalidations } = hookSetup();
    const { result } = renderHook(() => useCreateWorkItem(), { wrapper });

    await act(() => result.current.mutateAsync({ type: 'Bug', title: 'x', tags: ['new-tag'] }));
    expect(tagInvalidations()).toBe(1);
  });
});

describe('Refresh saved details', () => {
  it('tells the user when the refresh fails', async () => {
    api.get.mockReturnValue(new Promise(() => {}));
    api.post.mockRejectedValue(new Error('The server could not be reached.'));
    renderWithProviders(<ConnectionSection />);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Refresh saved details' }));
    await waitFor(() =>
      expect(screen.getByText('The server could not be reached.')).toBeInTheDocument(),
    );
  });
});
