import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makePipeline, makeRunDetail } from '../testing';
import { mockApi, renderScreen } from '../testHarness';
import { QueueSheet } from './QueueSheet';

afterEach(() => vi.unstubAllGlobals());

const open = (prefill = {}, onClose = vi.fn()) =>
  renderScreen(<QueueSheet open onClose={onClose} prefill={prefill} lockPipeline />, {
    path: '/',
    route: '/',
  });

describe('QueueSheet', () => {
  it('queues the prefilled branch and inputs after a review step, then opens the new run', async () => {
    let body: unknown;
    const mock = mockApi({
      '/api/pipelines': [makePipeline()],
      '/api/runs': (_url: URL, init?: RequestInit) => {
        body = JSON.parse(String(init?.body));
        return makeRunDetail({ id: 555, status: 'queued' });
      },
    });
    const onClose = vi.fn();
    open({ definitionId: 7, branch: 'dev/avery/fix', parameters: { env: 'ppe' } }, onClose);

    expect(await screen.findByText('Storefront CI')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByRole('dialog', { name: 'Confirm run' })).toBeInTheDocument();
    expect(mock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: 'Run pipeline' }));

    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent('/pipelines/run/555'),
    );
    expect(body).toEqual({
      definitionId: 7,
      branch: 'dev/avery/fix',
      templateParameters: { env: 'ppe' },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('will not queue a paused pipeline', async () => {
    mockApi({ '/api/pipelines': [makePipeline({ queueStatus: 'disabled' })] });
    open({ definitionId: 7 });

    expect(await screen.findByText('Storefront CI')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review' })).toBeDisabled();
  });

  it('keeps Review disabled until a pipeline is chosen', async () => {
    mockApi({ '/api/pipelines': [makePipeline()] });
    open();
    expect(await screen.findByText('Choose a pipeline')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review' })).toBeDisabled();
  });
});
