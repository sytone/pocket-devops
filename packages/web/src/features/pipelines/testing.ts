import type { PipelineSummary, RunDetail, RunSummary, TimelineNode } from '@pocket/shared';

/** Builders for tests. Only the fields a test cares about need to be given. */
export function makeRun(overrides: Partial<RunSummary> = {}): RunSummary {
  return {
    id: 101,
    buildNumber: '20260301.4',
    pipeline: { id: 7, name: 'Storefront CI', folder: '\\Storefront' },
    status: 'succeeded',
    reason: 'ci',
    branch: 'main',
    sourceVersion: 'abcdef1234567890',
    requestedFor: { id: 'u1', displayName: 'Avery Smith', uniqueName: 'avery@example.com' },
    queueTime: '2026-03-01T10:00:00Z',
    startTime: '2026-03-01T10:00:30Z',
    finishTime: '2026-03-01T10:05:30Z',
    durationMs: 300_000,
    tags: [],
    webUrl: 'https://dev.azure.com/contoso/FabrikamWeb/_build/results?buildId=101',
    ...overrides,
  };
}

export function makeRunDetail(overrides: Partial<RunDetail> = {}): RunDetail {
  return {
    ...makeRun(),
    repo: { id: 'r1', name: 'storefront' },
    parameters: {},
    templateParameters: {},
    validationResults: [],
    canCancel: false,
    ...overrides,
  };
}

export function makePipeline(overrides: Partial<PipelineSummary> = {}): PipelineSummary {
  return {
    id: 7,
    name: 'Storefront CI',
    folder: '\\Storefront',
    kind: 'yaml',
    queueStatus: 'enabled',
    defaultBranch: 'main',
    webUrl: 'https://dev.azure.com/contoso/FabrikamWeb/_build?definitionId=7',
    ...overrides,
  };
}

let nodeCounter = 0;

export function makeNode(overrides: Partial<TimelineNode> = {}): TimelineNode {
  nodeCounter += 1;
  return {
    id: `node-${nodeCounter}`,
    type: 'Task',
    name: `Node ${nodeCounter}`,
    status: 'succeeded',
    attempt: 1,
    issues: [],
    children: [],
    ...overrides,
  };
}
