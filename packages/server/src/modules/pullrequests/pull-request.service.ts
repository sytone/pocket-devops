import type {
  CommitSummary,
  CreateThreadInput,
  FileChange,
  FileDiff,
  MentionAlias,
  Page,
  PolicyEvaluation,
  PullRequestActionInput,
  PullRequestChanges,
  PullRequestComment,
  PullRequestDetail,
  PullRequestIteration,
  PullRequestListParams,
  PullRequestSummary,
  PullRequestThread,
  ReplyInput,
  ThreadStatusInput,
  UpdateDescriptionInput,
  VoteInput,
} from '@pocket/shared';
import { MAX_COMMENT_LENGTH, resolveMentions } from '@pocket/shared';
import { CACHE_POLICIES, type CacheFactory } from '../../core/cache-policy';
import { AppError, NotFoundError, ValidationError } from '../../core/errors';
import type { WebLinks } from '../../core/http/web-links';
import { toBranchRef } from '../../core/mapping';
import type { GitDiffService } from '../git/git-diff.service';
import { findChange, mapCommit, mapFileChanges, toDiffInput } from '../git/git.mapper';
import { describeWorkItems, type WorkItemLookup } from '../workitems/linked-work-items';
import type { CurrentUserProvider } from '../meta/meta.service';
import type { PullRequestGateway } from './pull-request.gateway';
import {
  mapIteration,
  mapPolicy,
  mapPullRequest,
  mapPullRequestDetail,
  mapThread,
  mapThreadComment,
  sortPolicies,
} from './pull-request.mapper';
import type { RawIterationChange, RawPullRequest, RawThread } from './raw-types';

const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';
const SEARCH_WINDOW = 300;
const CHANGES_PAGE = 500;
const MAX_CHANGES = 1000;

/** ADO expects numeric thread statuses on write. */
const THREAD_STATUS_CODE = {
  active: 1,
  fixed: 2,
  wontFix: 3,
  closed: 4,
  byDesign: 5,
  pending: 6,
} as const;
const COMMENT_TYPE_TEXT = 1;
/** Pull request file paths are compared case-insensitively, as Azure DevOps does. */
const samePath =
  (wanted: string) =>
  (path: string): boolean =>
    path.toLowerCase() === wanted.toLowerCase();

interface Location {
  repoId: string;
  repoName: string;
  projectId: string;
}

const matches = (haystack: string | undefined, needle: string): boolean =>
  (haystack ?? '').toLowerCase().includes(needle);

const locationOf = (raw: RawPullRequest): Location => ({
  repoId: raw.repository.id,
  repoName: raw.repository.name,
  projectId: raw.repository.project?.id ?? '',
});

function matchesQuery(pr: PullRequestSummary, needle: string): boolean {
  return (
    String(pr.id) === needle.replace(/^#|^!/, '') ||
    matches(pr.title, needle) ||
    matches(pr.sourceBranch, needle) ||
    matches(pr.targetBranch, needle) ||
    matches(pr.createdBy.displayName, needle) ||
    matches(pr.repo.name, needle)
  );
}

export class PullRequestService {
  /** Pull request ids are unique per organisation, so their location never changes. */
  private readonly locations;

  constructor(
    private readonly gateway: PullRequestGateway,
    private readonly links: WebLinks,
    private readonly me: CurrentUserProvider,
    private readonly workItems: WorkItemLookup,
    private readonly diffs: GitDiffService,
    caches: CacheFactory,
    /** This organization's mention aliases (see MENTION_ALIASES). */
    private readonly mentions: readonly MentionAlias[] = [],
  ) {
    this.locations = caches.create<Location>(CACHE_POLICIES.pullRequestLocation);
  }

  // --- lookup ---------------------------------------------------------------------------------

  /** Remembers where each pull request lives; never fails the request. */
  private remember(raws: readonly RawPullRequest[]): Promise<void> {
    return this.locations.setMany(raws.map((raw) => [String(raw.pullRequestId), locationOf(raw)]));
  }

  private locate(project: string, id: number): Promise<Location> {
    return this.locations.getOrLoad(String(id), async () =>
      locationOf(await this.gateway.getById(project, id)),
    );
  }

  // --- list & detail --------------------------------------------------------------------------

  async list(project: string, params: PullRequestListParams): Promise<Page<PullRequestSummary>> {
    const query = params.q?.trim().toLowerCase();
    const idMatch = query ? /^[#!]?(\d{1,9})$/.exec(query) : null;
    if (idMatch) {
      const found = await this.findById(project, Number(idMatch[1]));
      if (found) return { items: [found], hasMore: false };
    }

    const me = params.role === 'any' ? undefined : await this.me.getCurrentUser();
    const windowed = query !== undefined && query !== '';
    const raws = await this.gateway.search(project, {
      status: params.status,
      creatorId: params.role === 'createdByMe' ? me?.id : undefined,
      reviewerId: params.role === 'reviewingMe' ? me?.id : undefined,
      repositoryId: params.repo,
      targetRefName: params.targetBranch ? toBranchRef(params.targetBranch) : undefined,
      top: windowed ? SEARCH_WINDOW : params.limit + 1,
      skip: windowed ? 0 : params.offset,
    });
    await this.remember(raws);
    let all = raws.map((raw) => mapPullRequest(raw, project, this.links));

    if (windowed) {
      all = all.filter((pr) => matchesQuery(pr, query));
      const items = all.slice(params.offset, params.offset + params.limit);
      const hasMore = all.length > params.offset + params.limit;
      return { items, hasMore, nextOffset: hasMore ? params.offset + params.limit : undefined };
    }

    const hasMore = all.length > params.limit;
    return {
      items: all.slice(0, params.limit),
      hasMore,
      nextOffset: hasMore ? params.offset + params.limit : undefined,
    };
  }

  private async findById(project: string, id: number): Promise<PullRequestSummary | undefined> {
    try {
      const raw = await this.gateway.getById(project, id);
      await this.remember([raw]);
      return mapPullRequest(raw, project, this.links);
    } catch (error) {
      if (error instanceof AppError && error.status === 404) return undefined;
      throw error;
    }
  }

  async get(project: string, id: number): Promise<PullRequestDetail> {
    const raw = await this.gateway.getById(project, id);
    return this.toDetail(project, raw);
  }

  private async toDetail(project: string, raw: RawPullRequest): Promise<PullRequestDetail> {
    await this.remember([raw]);
    const location = locationOf(raw);
    const [refs, me] = await Promise.all([
      this.gateway.getWorkItemRefs(project, location.repoId, raw.pullRequestId),
      this.me.getCurrentUser(),
    ]);
    const ids = refs
      .map((ref) => Number(ref.id))
      .filter((value) => Number.isInteger(value) && value > 0);
    const workItems = await describeWorkItems(this.workItems, project, ids).catch(() =>
      ids.map((id) => ({ id })),
    );
    return mapPullRequestDetail(raw, project, this.links, workItems, me.id);
  }

  // --- reads ------------------------------------------------------------------------------------

  async getPolicies(project: string, id: number): Promise<PolicyEvaluation[]> {
    const location = await this.locate(project, id);
    if (!location.projectId) return [];
    const raws = await this.gateway.getPolicies(project, location.projectId, id);
    return sortPolicies(raws.filter((raw) => raw.configuration.isEnabled !== false).map(mapPolicy));
  }

  async getThreads(project: string, id: number): Promise<PullRequestThread[]> {
    const location = await this.locate(project, id);
    const raws = await this.gateway.getThreads(project, location.repoId, id);
    return raws
      .map(mapThread)
      .filter((thread): thread is PullRequestThread => thread !== undefined);
  }

  async getIterations(project: string, id: number): Promise<PullRequestIteration[]> {
    const location = await this.locate(project, id);
    return (await this.gateway.getIterations(project, location.repoId, id)).map(mapIteration);
  }

  async getCommits(project: string, id: number): Promise<CommitSummary[]> {
    const location = await this.locate(project, id);
    const raws = await this.gateway.getCommits(project, location.repoId, id);
    return raws.map((raw) => mapCommit(raw, location.repoName, project, this.links));
  }

  async getChanges(project: string, id: number, iteration?: number): Promise<PullRequestChanges> {
    const location = await this.locate(project, id);
    const resolved = await this.resolveIteration(project, location, id, iteration);
    const { entries, truncated } = await this.loadChanges(project, location, id, resolved);
    const changes: FileChange[] = mapFileChanges(entries);
    return { iteration: resolved, changes, truncated };
  }

  async getFileDiff(
    project: string,
    id: number,
    path: string,
    iteration?: number,
  ): Promise<FileDiff> {
    const location = await this.locate(project, id);
    const resolved = await this.resolveIteration(project, location, id, iteration);
    const { entries } = await this.loadChanges(project, location, id, resolved);
    const found = findChange(entries, samePath(path));
    if (!found) throw new NotFoundError(`${path} is not part of this pull request.`);
    return this.diffs.diff(project, location.repoId, toDiffInput(found.change, found.path));
  }

  private async resolveIteration(
    project: string,
    location: Location,
    id: number,
    requested?: number,
  ): Promise<number> {
    if (requested) return requested;
    const iterations = await this.gateway.getIterations(project, location.repoId, id);
    const latest = Math.max(0, ...iterations.map((iteration) => iteration.id));
    if (latest === 0) throw new NotFoundError('This pull request has no iterations yet.');
    return latest;
  }

  private async loadChanges(
    project: string,
    location: Location,
    id: number,
    iteration: number,
  ): Promise<{ entries: RawIterationChange[]; truncated: boolean }> {
    const entries: RawIterationChange[] = [];
    let skip = 0;
    for (;;) {
      const page = await this.gateway.getIterationChanges(project, location.repoId, id, iteration, {
        top: CHANGES_PAGE,
        skip,
      });
      const batch = page.changeEntries ?? [];
      entries.push(...batch);
      if (!page.nextSkip || batch.length === 0) return { entries, truncated: false };
      if (entries.length >= MAX_CHANGES) return { entries, truncated: true };
      skip = page.nextSkip;
    }
  }

  async updateDescription(
    project: string,
    id: number,
    { description, expectedDescription }: UpdateDescriptionInput,
  ): Promise<{ description: string }> {
    // Git 7.1 has no conditional description update. Check the full PR immediately before writing.
    const raw = await this.gateway.getById(project, id);
    if (raw.status !== 'active') {
      throw new AppError(409, 'PR_INACTIVE', 'Only active pull requests can be edited.');
    }
    const current = raw.description ?? '';
    if (current === description) return { description };
    if (current !== expectedDescription) {
      throw new AppError(
        409,
        'DESCRIPTION_CHANGED',
        'The description changed while you were editing.',
        'Copy your draft and reopen the editor to review the latest version.',
      );
    }
    const updated = await this.gateway.patch(project, raw.repository.id, id, { description });
    return { description: updated.description ?? description };
  }

  // --- reviewing --------------------------------------------------------------------------------

  async vote(project: string, id: number, input: VoteInput): Promise<PullRequestDetail> {
    const [location, me] = await Promise.all([this.locate(project, id), this.me.getCurrentUser()]);
    await this.gateway.putReviewer(project, location.repoId, id, me.id, { vote: input.vote });
    return this.get(project, id);
  }

  async createThread(
    project: string,
    id: number,
    input: CreateThreadInput,
  ): Promise<PullRequestThread> {
    if (input.line !== undefined && !input.filePath) {
      throw new ValidationError('A line comment needs the file it belongs to.');
    }
    const location = await this.locate(project, id);
    const body: Record<string, unknown> = {
      comments: [
        {
          parentCommentId: 0,
          content: this.outgoing(input.content),
          commentType: COMMENT_TYPE_TEXT,
        },
      ],
      status: THREAD_STATUS_CODE[input.status ?? 'active'],
    };
    if (input.filePath) {
      body.threadContext = this.threadContext(input);
      const tracking = await this.trackingContext(project, location, id, input.filePath);
      if (tracking) body.pullRequestThreadContext = tracking;
    }
    const raw = await this.gateway.createThread(project, location.repoId, id, body);
    return this.requireThread(raw);
  }

  /** Comment text as Azure DevOps should receive it: aliases such as `@helper` become native mentions. */
  private outgoing(content: string): string {
    const resolved = resolveMentions(content, this.mentions);
    if (resolved.length > MAX_COMMENT_LENGTH) {
      throw new ValidationError(
        `The comment is too long once mentions are expanded (${MAX_COMMENT_LENGTH.toLocaleString('en-US')} characters at most).`,
      );
    }
    return resolved;
  }

  private threadContext(input: CreateThreadInput): Record<string, unknown> {
    if (!input.filePath) return {};
    const context: Record<string, unknown> = { filePath: input.filePath };
    if (input.line === undefined) return context;
    const prefix = input.side === 'left' ? 'left' : 'right';
    context[`${prefix}FileStart`] = { line: input.line, offset: 1 };
    context[`${prefix}FileEnd`] = { line: input.line, offset: 2 };
    return context;
  }

  /** Ties an inline comment to the latest iteration, as the web UI does. Best effort. */
  private async trackingContext(
    project: string,
    location: Location,
    id: number,
    filePath: string,
  ): Promise<Record<string, unknown> | undefined> {
    try {
      const iteration = await this.resolveIteration(project, location, id);
      const { entries } = await this.loadChanges(project, location, id, iteration);
      const entry = findChange(entries, samePath(filePath))?.change;
      if (!entry?.changeTrackingId) return undefined;
      return {
        iterationContext: { firstComparingIteration: 1, secondComparingIteration: iteration },
        changeTrackingId: entry.changeTrackingId,
      };
    } catch {
      return undefined;
    }
  }

  async reply(
    project: string,
    id: number,
    threadId: number,
    input: ReplyInput,
  ): Promise<PullRequestComment> {
    const content = this.outgoing(input.content);
    const location = await this.locate(project, id);
    const raw = await this.gateway.addComment(project, location.repoId, id, threadId, {
      content,
      parentCommentId: input.parentCommentId,
      commentType: COMMENT_TYPE_TEXT,
    });
    return mapThreadComment(raw);
  }

  async setThreadStatus(
    project: string,
    id: number,
    threadId: number,
    input: ThreadStatusInput,
  ): Promise<PullRequestThread> {
    const location = await this.locate(project, id);
    const raw = await this.gateway.patchThread(project, location.repoId, id, threadId, {
      status: THREAD_STATUS_CODE[input.status],
    });
    return this.requireThread(raw);
  }

  private requireThread(raw: RawThread): PullRequestThread {
    const thread = mapThread(raw);
    if (!thread) throw new NotFoundError('The thread has no visible comments.');
    return thread;
  }

  // --- lifecycle --------------------------------------------------------------------------------

  async act(
    project: string,
    id: number,
    input: PullRequestActionInput,
  ): Promise<PullRequestDetail> {
    const location = await this.locate(project, id);
    const body = await this.actionBody(project, id, input);
    await this.gateway.patch(project, location.repoId, id, body);
    return this.get(project, id);
  }

  private async actionBody(
    project: string,
    id: number,
    input: PullRequestActionInput,
  ): Promise<unknown> {
    switch (input.action) {
      case 'publish':
        return { isDraft: false };
      case 'draft':
        return { isDraft: true };
      case 'abandon':
        return { status: 'abandoned' };
      case 'reactivate':
        return { status: 'active' };
      case 'cancelAutoComplete':
        return { autoCompleteSetBy: { id: EMPTY_GUID } };
      case 'setAutoComplete': {
        const [me, raw] = await Promise.all([
          this.me.getCurrentUser(),
          this.gateway.getById(project, id),
        ]);
        return {
          autoCompleteSetBy: { id: me.id },
          completionOptions: this.completionOptions(raw, input),
        };
      }
      case 'complete': {
        const raw = await this.gateway.getById(project, id);
        const sourceCommit = raw.lastMergeSourceCommit?.commitId;
        if (!sourceCommit)
          throw new ValidationError('The pull request has no merge source yet. Try again shortly.');
        return {
          status: 'completed',
          lastMergeSourceCommit: { commitId: sourceCommit },
          completionOptions: this.completionOptions(raw, input),
        };
      }
    }
  }

  /** Explicit choices win, then what the pull request already has, then sensible defaults. */
  private completionOptions(
    raw: RawPullRequest,
    input: PullRequestActionInput,
  ): Record<string, unknown> {
    const existing = raw.completionOptions;
    return {
      deleteSourceBranch: input.deleteSourceBranch ?? existing?.deleteSourceBranch ?? false,
      mergeStrategy: input.mergeStrategy ?? existing?.mergeStrategy ?? 'noFastForward',
      transitionWorkItems: input.transitionWorkItems ?? existing?.transitionWorkItems ?? true,
    };
  }
}
