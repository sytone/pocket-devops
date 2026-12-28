import { describe, expect, it } from 'vitest';
import { WebLinks } from '../../core/http/web-links';
import {
  mapAnchor,
  mapPolicy,
  mapPullRequest,
  mapPullRequestDetail,
  mapReviewer,
  mapThread,
  sortPolicies,
  sortReviewers,
} from './pull-request.mapper';
import type { RawPolicyEvaluation, RawPullRequest, RawThread } from './raw-types';

const links = new WebLinks('contoso');

const pr = (overrides: Partial<RawPullRequest> = {}): RawPullRequest => ({
  pullRequestId: 42,
  status: 'active',
  creationDate: '2026-01-01T00:00:00Z',
  title: 'Add meter',
  sourceRefName: 'refs/heads/feature/meter',
  targetRefName: 'refs/heads/main',
  repository: { id: 'r1', name: 'storefront' },
  createdBy: { id: 'u1', displayName: 'Ada', uniqueName: 'ada@contoso.example' },
  ...overrides,
});

describe('mapPullRequest', () => {
  it('shortens branches, filters labels and links to the official UI', () => {
    const mapped = mapPullRequest(
      pr({
        labels: [{ name: 'keep' }, { name: 'gone', active: false }],
        isDraft: true,
        closedDate: '0001-01-01T00:00:00Z',
      }),
      'FabrikamWeb',
      links,
    );
    expect(mapped).toMatchObject({
      id: 42,
      sourceBranch: 'feature/meter',
      targetBranch: 'main',
      isDraft: true,
      labels: ['keep'],
      closedDate: undefined,
      hasAutoComplete: false,
      webUrl: 'https://dev.azure.com/contoso/FabrikamWeb/_git/storefront/pullrequest/42',
    });
  });

  it('normalises unknown statuses to active and detects auto-complete', () => {
    expect(mapPullRequest(pr({ status: 'notSet' }), 'p', links).status).toBe('active');
    expect(mapPullRequest(pr({ status: 'completed' }), 'p', links).status).toBe('completed');
    expect(
      mapPullRequest(pr({ autoCompleteSetBy: { id: 'u1', displayName: 'Ada' } }), 'p', links)
        .hasAutoComplete,
    ).toBe(true);
  });
});

describe('mapPullRequestDetail', () => {
  it('finds my vote and reads completion options', () => {
    const detail = mapPullRequestDetail(
      pr({
        reviewers: [{ id: 'me', displayName: 'Me', vote: 10 }],
        completionOptions: { mergeStrategy: 'squash', deleteSourceBranch: true },
        lastMergeSourceCommit: { commitId: 'abc' },
      }),
      'p',
      links,
      [{ id: 5, title: 'Story' }],
      'me',
    );
    expect(detail.myVote).toBe(10);
    expect(detail.sourceCommitId).toBe('abc');
    expect(detail.completionOptions).toMatchObject({
      mergeStrategy: 'squash',
      squashMerge: true,
      deleteSourceBranch: true,
      transitionWorkItems: true,
    });
    expect(detail.workItems).toHaveLength(1);
  });

  it('only exposes the completer on closed pull requests', () => {
    const closedBy = { id: 'c', displayName: 'Closer' };
    expect(
      mapPullRequestDetail(pr({ closedBy }), 'p', links, [], 'me').completedBy,
    ).toBeUndefined();
    expect(
      mapPullRequestDetail(pr({ status: 'completed', closedBy }), 'p', links, [], 'me').completedBy
        ?.displayName,
    ).toBe('Closer');
  });
});

describe('reviewers', () => {
  const reviewer = (name: string, extra: object = {}) =>
    mapReviewer({ id: name, displayName: name, ...extra });

  it('orders required first, then voters, then people before groups, then by name', () => {
    const sorted = sortReviewers([
      reviewer('zed'),
      reviewer('group', { isContainer: true, vote: 10 }),
      reviewer('bob', { vote: 10 }),
      reviewer('amy', { vote: -5 }),
      reviewer('req', { isRequired: true }),
    ]);
    expect(sorted.map((r) => r.identity.displayName)).toEqual([
      'req',
      'amy',
      'bob',
      'group',
      'zed',
    ]);
  });
});

describe('mapThread', () => {
  const thread = (overrides: Partial<RawThread> = {}): RawThread => ({
    id: 1,
    publishedDate: '2026-01-01T00:00:00Z',
    status: 'active',
    comments: [
      {
        id: 1,
        content: 'Looks off',
        publishedDate: '2026-01-01T00:00:00Z',
        commentType: 'text',
        author: { id: 'a', displayName: 'A' },
      },
    ],
    ...overrides,
  });

  it('hides deleted threads and threads whose comments were all deleted', () => {
    expect(mapThread(thread({ isDeleted: true }))).toBeUndefined();
    expect(
      mapThread(thread({ comments: [{ id: 1, publishedDate: 'x', isDeleted: true }] })),
    ).toBeUndefined();
    expect(mapThread(thread({ comments: [] }))).toBeUndefined();
  });

  it('marks service-written threads (no status, only system comments) as system', () => {
    const system = mapThread(
      thread({
        status: undefined,
        comments: [{ id: 1, content: 'Ada voted 10', publishedDate: 'x', commentType: 'system' }],
      }),
    );
    expect(system?.isSystem).toBe(true);
  });

  it('keeps bot feedback visible: system comments WITH a status are real discussion', () => {
    const bot = mapThread(
      thread({
        status: 'active',
        comments: [{ id: 1, content: 'Questionnaire', publishedDate: 'x', commentType: 'system' }],
      }),
    );
    expect(bot?.isSystem).toBe(false);
  });

  it('drops deleted comments from a visible thread and maps statuses', () => {
    const mapped = mapThread(
      thread({
        status: 'wontFix',
        comments: [
          { id: 1, content: 'keep', publishedDate: 'x', commentType: 'text' },
          { id: 2, content: 'gone', publishedDate: 'x', commentType: 'text', isDeleted: true },
        ],
      }),
    );
    expect(mapped?.status).toBe('wontFix');
    expect(mapped?.comments.map((c) => c.content)).toEqual(['keep']);
  });
});

describe('mapAnchor', () => {
  it('reads right-side line ranges and falls back to the start line', () => {
    expect(
      mapAnchor({ filePath: '/a.ts', rightFileStart: { line: 4 }, rightFileEnd: { line: 6 } }),
    ).toEqual({
      filePath: '/a.ts',
      startLine: 4,
      endLine: 6,
      side: 'right',
    });
    expect(mapAnchor({ filePath: '/a.ts', leftFileStart: { line: 9 } })).toEqual({
      filePath: '/a.ts',
      startLine: 9,
      endLine: 9,
      side: 'left',
    });
  });

  it('supports file-level comments and no anchor', () => {
    expect(mapAnchor({ filePath: '/a.ts' })).toEqual({ filePath: '/a.ts', side: 'right' });
    expect(mapAnchor(null)).toBeUndefined();
    expect(mapAnchor({})).toBeUndefined();
  });
});

describe('policies', () => {
  const policy = (
    overrides: Partial<RawPolicyEvaluation> & {
      type?: string;
      settings?: Record<string, unknown>;
      blocking?: boolean;
    } = {},
  ): RawPolicyEvaluation => ({
    evaluationId: overrides.evaluationId ?? 'e',
    status: overrides.status ?? 'approved',
    configuration: {
      isBlocking: overrides.blocking ?? true,
      type: { displayName: overrides.type ?? 'Build' },
      settings: overrides.settings,
    },
    context: overrides.context,
  });

  it('names policies from their settings', () => {
    expect(mapPolicy(policy({ type: 'Build', settings: { displayName: 'CI build' } })).name).toBe(
      'CI build',
    );
    expect(
      mapPolicy(policy({ type: 'Status', settings: { statusGenre: 'ci', statusName: 'coverage' } }))
        .name,
    ).toBe('ci/coverage');
    expect(mapPolicy(policy({ type: 'Status' })).name).toBe('Status check');
    expect(mapPolicy(policy({ type: 'Require a merge strategy' })).name).toBe(
      'Require a merge strategy',
    );
  });

  it('explains reviewer policies and links builds', () => {
    expect(
      mapPolicy(
        policy({ type: 'Minimum number of reviewers', settings: { minimumApproverCount: 2 } }),
      ).message,
    ).toBe('At least 2 approvals needed');
    expect(
      mapPolicy(
        policy({ type: 'Minimum number of reviewers', settings: { minimumApproverCount: 1 } }),
      ).message,
    ).toBe('At least 1 approval needed');
    expect(mapPolicy(policy({ context: { buildId: 77 } })).buildId).toBe(77);
  });

  it('treats unknown statuses as queued', () => {
    expect(mapPolicy(policy({ status: 'weird' })).status).toBe('queued');
  });

  it('sorts what blocks the merge to the top', () => {
    const sorted = sortPolicies([
      mapPolicy(policy({ evaluationId: '1', status: 'approved', settings: { displayName: 'A' } })),
      mapPolicy(policy({ evaluationId: '2', status: 'rejected', settings: { displayName: 'B' } })),
      mapPolicy(policy({ evaluationId: '3', status: 'running', settings: { displayName: 'C' } })),
      mapPolicy(
        policy({ evaluationId: '4', status: 'notApplicable', settings: { displayName: 'D' } }),
      ),
    ]);
    expect(sorted.map((p) => p.id)).toEqual(['2', '3', '1', '4']);
  });
});
