import type {
  BranchOption,
  BuildArtifact,
  BuildChange,
  LinkedWorkItem,
  LogChunk,
  PipelineSummary,
  QueueRunInput,
  RefInfo,
  RunDetail,
  RunListParams,
  RunSummary,
  RunTimeline,
  TestSummary,
  TokenPage,
} from '@pocket/shared';
import { CACHE_POLICIES, type CacheFactory } from '../../core/cache-policy';
import { NotFoundError } from '../../core/errors';
import type { WebLinks } from '../../core/http/web-links';
import { shortRefName, toBranchRef } from '../../core/mapping';
import type { CurrentUserProvider } from '../meta/meta.service';
import { describeWorkItems, type WorkItemLookup } from '../workitems/linked-work-items';
import type { PipelineGateway } from './pipeline.gateway';
import { mapBuildChange, mapArtifact, summarizeTests } from './mapping/run-outputs';
import { mapPipeline, sortPipelines } from './mapping/pipelines';
import { mapRun, mapRunDetail } from './mapping/runs';
import { REASON_FILTER } from './mapping/status';
import { buildTimeline } from './mapping/timeline';
import type { RawBuildLog } from './raw-types';

/** Lists the branches of a repository; satisfied by the git module. */
export interface BranchSource {
  listRefs(
    project: string,
    repo: string,
    options: { kind: 'heads' | 'tags'; q?: string; withStats: boolean },
  ): Promise<RefInfo[]>;
}

/** Log sizes are read once per chunk request; a short cache avoids refetching the list each time. */
const MAX_CHANGES = 100;
const MAX_BRANCH_OPTIONS = 100;

export class PipelineService {
  private readonly definitions;
  private readonly logLists;

  constructor(
    private readonly gateway: PipelineGateway,
    private readonly links: WebLinks,
    private readonly me: CurrentUserProvider,
    private readonly workItems: WorkItemLookup,
    private readonly branches: BranchSource,
    caches: CacheFactory,
  ) {
    this.definitions = caches.create<PipelineSummary[]>(CACHE_POLICIES.pipelineDefinitions);
    this.logLists = caches.create<RawBuildLog[]>(CACHE_POLICIES.buildLogList);
  }

  // --- pipelines ------------------------------------------------------------------------------

  async listPipelines(project: string, q?: string): Promise<PipelineSummary[]> {
    const all = await this.definitions.getOrLoad(project, async () =>
      sortPipelines(
        (await this.gateway.listDefinitions(project)).map((raw) =>
          mapPipeline(raw, project, this.links),
        ),
      ),
    );
    const needle = q?.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((pipeline) =>
      `${pipeline.folder}\\${pipeline.name}`.toLowerCase().includes(needle),
    );
  }

  async getBranches(project: string, definitionId: number, q?: string): Promise<BranchOption[]> {
    const definition = await this.gateway.getDefinition(project, definitionId);
    const repo = definition.repository;
    const defaultBranch = repo?.defaultBranch ? shortRefName(repo.defaultBranch) : undefined;

    if (repo?.type !== 'TfsGit' || !repo.id) {
      return defaultBranch ? [{ name: defaultBranch, isDefault: true }] : [];
    }
    const refs = await this.branches.listRefs(project, repo.id, {
      kind: 'heads',
      q,
      withStats: false,
    });
    const options = refs
      .slice(0, MAX_BRANCH_OPTIONS)
      .map((ref): BranchOption => ({ name: ref.name, isDefault: ref.name === defaultBranch }));

    // The default branch may fall outside the first page of a long, alphabetical list.
    const wanted = !q || defaultBranch?.toLowerCase().includes(q.toLowerCase());
    if (defaultBranch && wanted && !options.some((option) => option.isDefault)) {
      options.push({ name: defaultBranch, isDefault: true });
    }
    return options.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }

  // --- runs -------------------------------------------------------------------------------------

  async listRuns(project: string, params: RunListParams): Promise<TokenPage<RunSummary>> {
    const me = params.requestedBy === 'me' ? await this.me.getCurrentUser() : undefined;
    const page = await this.gateway.listBuilds(project, {
      definitionId: params.definitionId,
      statusFilter: params.result ? 'completed' : params.status,
      resultFilter: params.result,
      branchName: params.branch ? toBranchRef(params.branch) : undefined,
      requestedFor: me?.displayName,
      reasonFilter: params.reason ? REASON_FILTER[params.reason] : undefined,
      top: params.limit,
      continuationToken: params.continuationToken,
    });
    return {
      items: page.builds.map((raw) => mapRun(raw, project, this.links)),
      hasMore: page.continuationToken !== undefined,
      continuationToken: page.continuationToken,
    };
  }

  async getRun(project: string, id: number): Promise<RunDetail> {
    return mapRunDetail(await this.gateway.getBuild(project, id), project, this.links);
  }

  async getTimeline(project: string, id: number): Promise<RunTimeline> {
    const timeline = await this.gateway.getTimeline(project, id);
    return buildTimeline(id, timeline?.records ?? []);
  }

  async getLog(
    project: string,
    id: number,
    logId: number,
    range: { start: number; end?: number; limit: number },
  ): Promise<LogChunk> {
    const logs = await this.logLists.getOrLoad(`${project}:${id}`, () =>
      this.gateway.listLogs(project, id),
    );
    const info = logs.find((log) => log.id === logId);
    if (!info) throw new NotFoundError(`Log ${logId} was not found in run ${id}.`);
    const total = info.lineCount ?? 0;
    const start = range.start;
    const end = Math.min(range.end ?? start + range.limit - 1, start + range.limit - 1, total);
    if (total === 0 || start > end) {
      return {
        logId,
        startLine: start,
        endLine: start - 1,
        totalLines: total,
        lines: [],
        hasMore: false,
      };
    }
    const text = await this.gateway.getLogText(project, id, logId, start, end);
    const lines = text.split(/\r?\n/);
    if (lines.at(-1) === '') lines.pop();
    return {
      logId,
      startLine: start,
      endLine: start + lines.length - 1,
      totalLines: total,
      lines,
      hasMore: end < total,
    };
  }

  async getArtifacts(project: string, id: number): Promise<BuildArtifact[]> {
    return (await this.gateway.listArtifacts(project, id)).map(mapArtifact);
  }

  /** Streams an artifact as a zip; the caller pipes the Response to the client. */
  openArtifact(project: string, id: number, name: string): Promise<Response> {
    return this.gateway.openArtifactZip(project, id, name);
  }

  async getChanges(project: string, id: number): Promise<BuildChange[]> {
    const [changes, build] = await Promise.all([
      this.gateway.getChanges(project, id, MAX_CHANGES),
      this.gateway.getBuild(project, id),
    ]);
    const repo = build.repository;
    const linkable = repo?.type === 'TfsGit' && repo.name;
    return changes.map((change) =>
      mapBuildChange(
        change,
        linkable ? this.links.commit(project, repo.name as string, change.id) : undefined,
      ),
    );
  }

  async getWorkItems(project: string, id: number): Promise<LinkedWorkItem[]> {
    const refs = await this.gateway.getWorkItemRefs(project, id);
    const ids = refs
      .map((ref) => Number(ref.id))
      .filter((value) => Number.isInteger(value) && value > 0);
    return describeWorkItems(this.workItems, project, ids).catch(() =>
      ids.map((workItemId) => ({ id: workItemId })),
    );
  }

  async getTests(project: string, id: number): Promise<TestSummary> {
    return summarizeTests(await this.gateway.getTestRuns(project, id));
  }

  // --- actions ----------------------------------------------------------------------------------

  async queue(project: string, input: QueueRunInput): Promise<RunDetail> {
    const raw = await this.gateway.queueBuild(project, {
      definitionId: input.definitionId,
      sourceBranch: input.branch ? toBranchRef(input.branch) : undefined,
      templateParameters: input.templateParameters,
      parameters: input.variables,
    });
    this.definitions.invalidate(project);
    return mapRunDetail(raw, project, this.links);
  }

  async cancel(project: string, id: number): Promise<RunDetail> {
    const raw = await this.gateway.patchBuild(project, id, { status: 'cancelling' });
    return mapRunDetail(raw, project, this.links);
  }

  async retryStage(
    project: string,
    id: number,
    stage: string,
    forceRetryAllJobs: boolean,
  ): Promise<RunTimeline> {
    const timeline = await this.getTimeline(project, id);
    if (!timeline.stages.some((node) => node.identifier === stage)) {
      throw new NotFoundError(`Stage "${stage}" was not found in this run.`);
    }
    await this.gateway.retryStage(project, id, stage, forceRetryAllJobs);
    return this.getTimeline(project, id);
  }
}
