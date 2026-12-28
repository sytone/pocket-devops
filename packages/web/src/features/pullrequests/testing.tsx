import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ToastProvider } from '@/ui';
import type {
  DiffLine,
  FileChange,
  FileDiff,
  IdentityRef,
  PolicyEvaluation,
  PullRequestComment,
  PullRequestDetail,
  PullRequestSummary,
  PullRequestThread,
  Reviewer,
} from '@pocket/shared';

/** Fixtures and a render helper shared by this feature's tests. Not imported by app code. */

/** Renders inside the providers the feature's hooks expect: query cache, router and toasts. */
export function renderWithApp(ui: ReactElement, route = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

export const avery: IdentityRef = {
  id: 'u-avery',
  displayName: 'Avery Smith',
  uniqueName: 'avery@example.com',
};
export const ana: IdentityRef = {
  id: 'u-ana',
  displayName: 'Ana Silva',
  uniqueName: 'ana@example.com',
};
export const team: IdentityRef = {
  id: 'g-team',
  displayName: '[FabrikamWeb]\\Reviewers',
  uniqueName: 'vstfs:///team',
};

export const makeReviewer = (overrides: Partial<Reviewer> = {}): Reviewer => ({
  identity: ana,
  vote: 0,
  isRequired: false,
  hasDeclined: false,
  isFlagged: false,
  isContainer: false,
  ...overrides,
});

export const makePullRequest = (
  overrides: Partial<PullRequestSummary> = {},
): PullRequestSummary => ({
  id: 4321,
  repo: { id: 'repo-1', name: 'StorefrontService' },
  title: 'Fix rounding in the price calculator',
  status: 'active',
  isDraft: false,
  createdBy: avery,
  creationDate: '2026-03-01T10:00:00Z',
  sourceBranch: 'users/avery/rounding',
  targetBranch: 'main',
  mergeStatus: 'succeeded',
  reviewers: [],
  labels: [],
  hasAutoComplete: false,
  webUrl: 'https://dev.azure.com/contoso/FabrikamWeb/_git/StorefrontService/pullrequest/4321',
  ...overrides,
});

export const makeDetail = (overrides: Partial<PullRequestDetail> = {}): PullRequestDetail => ({
  ...makePullRequest(),
  workItems: [],
  canActAsReviewer: true,
  ...overrides,
});

export const makePolicy = (overrides: Partial<PolicyEvaluation> = {}): PolicyEvaluation => ({
  id: 'policy-1',
  name: 'Build validation',
  status: 'approved',
  isBlocking: true,
  isEnabled: true,
  ...overrides,
});

export const makeComment = (overrides: Partial<PullRequestComment> = {}): PullRequestComment => ({
  id: 1,
  author: ana,
  content: 'Looks off to me.',
  publishedDate: '2026-03-01T11:00:00Z',
  lastUpdatedDate: '2026-03-01T11:00:00Z',
  commentType: 'text',
  isDeleted: false,
  likeCount: 0,
  ...overrides,
});

export const makeThread = (overrides: Partial<PullRequestThread> = {}): PullRequestThread => ({
  id: 1,
  status: 'active',
  isSystem: false,
  publishedDate: '2026-03-01T11:00:00Z',
  lastUpdatedDate: '2026-03-01T11:00:00Z',
  comments: [makeComment()],
  ...overrides,
});

export const makeChange = (path: string, overrides: Partial<FileChange> = {}): FileChange => ({
  path,
  changeType: 'edit',
  isFolder: false,
  ...overrides,
});

export const line = (
  type: DiffLine['type'],
  oldNumber?: number,
  newNumber?: number,
  text = '',
): DiffLine => ({
  type,
  text,
  ...(oldNumber === undefined ? {} : { oldNumber }),
  ...(newNumber === undefined ? {} : { newNumber }),
});

export const makeDiff = (lines: DiffLine[], overrides: Partial<FileDiff> = {}): FileDiff => ({
  path: '/src/meter.ts',
  changeType: 'edit',
  isBinary: false,
  tooLarge: false,
  additions: lines.filter((entry) => entry.type === 'add').length,
  deletions: lines.filter((entry) => entry.type === 'del').length,
  hunks: [{ oldStart: 1, oldLines: lines.length, newStart: 1, newLines: lines.length, lines }],
  ...overrides,
});
