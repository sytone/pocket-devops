import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RunTimeline } from '@pocket/shared';
import { makeNode, makePipeline, makeRun, makeRunDetail } from '../testing';
import { mockApi, renderScreen, requested } from '../testHarness';
import LogPage from './LogPage';
import PipelineDetailPage from './PipelineDetailPage';
import PipelinesPage from './PipelinesPage';
import RunDetailPage from './RunDetailPage';

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

const failedRun = makeRunDetail({
  status: 'failed',
  triggerMessage: 'Fix the parser',
  tags: ['nightly'],
  pullRequestId: undefined,
});

const timeline: RunTimeline = {
  runId: 101,
  ungrouped: [],
  stages: [
    makeNode({
      type: 'Stage',
      name: 'Build',
      status: 'failed',
      identifier: 'Build',
      durationMs: 120_000,
      children: [
        makeNode({
          type: 'Job',
          name: 'Build job',
          status: 'failed',
          children: [
            makeNode({
              type: 'Task',
              name: 'Compile',
              status: 'failed',
              logId: 5,
              issues: [{ type: 'error', message: 'CS1002: ; expected' }],
            }),
            makeNode({ type: 'Task', name: 'Publish', status: 'skipped' }),
          ],
        }),
      ],
    }),
  ],
};

const logLines = ['one', 'two', '##[error]CS1002: ; expected', 'four'];
const logChunk = (url: URL) => {
  const start = Number(url.searchParams.get('start') ?? 1);
  return {
    logId: 5,
    startLine: start,
    endLine: logLines.length,
    totalLines: logLines.length,
    lines: logLines.slice(start - 1),
    hasMore: false,
  };
};

const runRoutes = {
  '/api/runs/101': failedRun,
  '/api/runs/101/timeline': timeline,
  '/api/runs/101/workitems': [{ id: 42, title: 'Parser bug', state: 'Active' }],
  '/api/runs/101/changes': [
    {
      id: 'abcdef1234567890',
      message: 'Fix the parser\n\nbody',
      author: 'Avery Smith',
      webUrl: 'https://x',
    },
  ],
  '/api/runs/101/tests': {
    totalTests: 10,
    passedTests: 8,
    failedTests: 2,
    otherTests: 0,
    runs: [],
  },
  '/api/runs/101/artifacts': [
    { id: 1, name: 'drop', kind: 'Container', sizeBytes: 58 * 1024 ** 3, downloadable: true },
  ],
  '/api/runs/101/logs/5': logChunk,
};

describe('RunDetailPage', () => {
  const open = (search = '') =>
    renderScreen(<RunDetailPage />, {
      path: '/pipelines/run/:id',
      route: `/pipelines/run/101${search}`,
    });

  it('shows the header and a roll-up of what went wrong that links to the log', async () => {
    mockApi(runRoutes);
    open();

    expect(await screen.findByRole('heading', { name: 'Storefront CI' })).toBeInTheDocument();
    expect(await screen.findByText('Fix the parser')).toBeInTheDocument();
    const issue = await screen.findByRole('link', { name: /CS1002/ });
    expect(issue).toHaveAttribute('href', '/pipelines/run/101/log/5');
    expect(screen.getByRole('link', { name: /Parser bug/ })).toHaveAttribute('href', '/work/42');
  });

  it('keeps the tab in the address and lists stages, jobs and tasks', async () => {
    mockApi(runRoutes);
    open();
    await userEvent.click(await screen.findByRole('tab', { name: 'Stages' }));

    expect(screen.getByTestId('where')).toHaveTextContent('?tab=stages');
    expect(await screen.findByRole('link', { name: /Compile/ })).toHaveAttribute(
      'href',
      '/pipelines/run/101/log/5',
    );
    expect(screen.getByText('Publish')).toBeInTheDocument();
  });

  it('retries a failed stage by its identifier after confirmation', async () => {
    const mock = mockApi({ ...runRoutes, '/api/runs/101/stages/Build/retry': timeline });
    open('?tab=stages');
    await userEvent.click(await screen.findByRole('button', { name: /^Retry/ }));

    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('button', { name: /^Retry/ }));

    await waitFor(() => expect(requested(mock)).toContain('/api/runs/101/stages/Build/retry'));
    const post = mock.mock.calls.find(([url]) => String(url).endsWith('/retry'));
    expect(post?.[1]?.method).toBe('POST');
  });

  it('warns before a huge artifact is downloaded', async () => {
    mockApi(runRoutes);
    open('?tab=files');

    expect(await screen.findByText(/58(\.0)? GB/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(await screen.findByRole('dialog', { name: /large artifact/i })).toBeInTheDocument();
  });

  it('says so when the run does not exist', async () => {
    mockApi({});
    open();
    expect(await screen.findByText('Run not found')).toBeInTheDocument();
  });
});

describe('LogPage', () => {
  it('opens a failed step at its end and shows the lines with the step name as title', async () => {
    const mock = mockApi(runRoutes);
    renderScreen(<LogPage />, {
      path: '/pipelines/run/:id/log/:logId',
      route: '/pipelines/run/101/log/5',
    });

    expect(await screen.findByRole('heading', { name: 'Compile' })).toBeInTheDocument();
    expect(await screen.findByText(/##\[error\]CS1002|CS1002: ; expected/)).toBeInTheDocument();
    expect(requested(mock).some((url) => url.startsWith('/api/runs/101/logs/5?'))).toBe(true);
  });
});

describe('PipelinesPage', () => {
  const pipeline = makePipeline({ latestRun: makeRun() });
  const routes = {
    '/api/runs': {
      items: [makeRun({ id: 7, status: 'running', startTime: new Date().toISOString() })],
      hasMore: false,
    },
    '/api/pipelines': [
      pipeline,
      makePipeline({ id: 8, name: 'Storefront CD', queueStatus: 'paused' }),
    ],
  };

  it('lists runs with their status in words and filters through the address', async () => {
    const mock = mockApi(routes);
    renderScreen(<PipelinesPage />, { path: '/pipelines', route: '/pipelines' });

    expect(await screen.findByRole('heading', { name: 'Pipelines' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Storefront CI/ })).toHaveAttribute(
      'href',
      '/pipelines/run/7',
    );
    expect(
      within(screen.getByRole('link', { name: /Storefront CI/ })).getByText('Running'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Only mine/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/mine/));
    expect(requested(mock).some((url) => url.includes('requestedBy=me'))).toBe(true);
  });

  it('lists pipeline definitions on the second tab, paused ones marked', async () => {
    mockApi(routes);
    renderScreen(<PipelinesPage />, { path: '/pipelines', route: '/pipelines?tab=pipelines' });

    expect(await screen.findByRole('link', { name: /Storefront CD/ })).toHaveAttribute(
      'href',
      '/pipelines/def/8',
    );
    expect(screen.getByText('Paused')).toBeInTheDocument();
  });
});

describe('PipelineDetailPage', () => {
  it('shows the definition and its runs', async () => {
    mockApi({
      '/api/pipelines': [makePipeline({ yamlPath: '/ci.yml' })],
      '/api/runs': { items: [makeRun({ id: 9 })], hasMore: false },
    });
    renderScreen(<PipelineDetailPage />, { path: '/pipelines/def/:id', route: '/pipelines/def/7' });

    expect(await screen.findByRole('heading', { name: 'Storefront CI' })).toBeInTheDocument();
    expect(await screen.findByText('/ci.yml')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /#20260301\.4/ })).toHaveAttribute(
      'href',
      '/pipelines/run/9',
    );
    expect(screen.getByRole('button', { name: /Run pipeline/ })).toBeInTheDocument();
  });
});
