import type {
  BacklogLevel,
  Page,
  QueryTreeNode,
  TeamIteration,
  WorkItemQueryResult,
  WorkItemSummary,
} from '@pocket/shared';
import { unique } from '../../core/collections';
import type { RawWiqlResult } from './raw-types';
import type { WorkItemGateway } from './work-item.gateway';
import { mapBacklogLevel, mapIteration, mapQueryNode } from './mapping/metadata';
import { mapSummary } from './work-item.mapper';

/** Hard cap so one saved query or sprint cannot pull thousands of rows onto a phone. */
const MAX_ROWS = 500;

interface FlattenedIds {
  ids: number[];
  /** Nesting depth per id for tree queries. */
  depth: Map<number, number>;
}

/** Collapses flat, tree and one-hop WIQL results into an ordered id list. */
export function flattenQueryResult(result: RawWiqlResult): FlattenedIds {
  if (result.queryType === 'flat') {
    return { ids: (result.workItems ?? []).map((item) => item.id), depth: new Map() };
  }

  const relations = result.workItemRelations ?? [];
  const depth = new Map<number, number>();
  for (const relation of relations) {
    const sourceDepth = relation.source ? (depth.get(relation.source.id) ?? 0) + 1 : 0;
    if (!depth.has(relation.target.id)) depth.set(relation.target.id, sourceDepth);
  }
  return { ids: unique(relations.map((relation) => relation.target.id)), depth };
}

/** Saved queries, team sprints and backlogs: the "planning" side of work item management. */
export class WorkItemPlanningService {
  constructor(private readonly gateway: WorkItemGateway) {}

  async listQueries(project: string, parent?: string): Promise<QueryTreeNode[]> {
    return (await this.gateway.getQueries(project, parent)).map(mapQueryNode);
  }

  async runQuery(
    project: string,
    queryId: string,
    offset: number,
    limit: number,
  ): Promise<WorkItemQueryResult> {
    const result = await this.gateway.runSavedQuery(project, queryId, MAX_ROWS);
    const { ids, depth } = flattenQueryResult(result);
    const pageIds = ids.slice(offset, offset + limit);
    const items = (await this.gateway.getBatch(project, pageIds)).map((raw) => ({
      ...mapSummary(raw),
      indent: result.queryType === 'flat' ? undefined : depth.get(raw.id),
    }));
    const hasMore = ids.length > offset + limit;
    return {
      queryType: result.queryType,
      page: { items, total: ids.length, hasMore, nextOffset: hasMore ? offset + limit : undefined },
    };
  }

  async listIterations(project: string, team: string): Promise<TeamIteration[]> {
    return (await this.gateway.getTeamIterations(project, team)).map(mapIteration);
  }

  async getIterationItems(
    project: string,
    team: string,
    iterationId: string,
  ): Promise<Page<WorkItemSummary>> {
    const ids = unique(await this.gateway.getIterationWorkItemIds(project, team, iterationId));
    return this.hydrate(project, ids);
  }

  async listBacklogLevels(project: string, team: string): Promise<BacklogLevel[]> {
    return (await this.gateway.getBacklogLevels(project, team))
      .map(mapBacklogLevel)
      .filter((level) => !level.isHidden)
      .sort((a, b) => a.rank - b.rank);
  }

  async getBacklogItems(
    project: string,
    team: string,
    levelId: string,
  ): Promise<Page<WorkItemSummary>> {
    const ids = unique(await this.gateway.getBacklogWorkItemIds(project, team, levelId));
    return this.hydrate(project, ids);
  }

  private async hydrate(project: string, ids: number[]): Promise<Page<WorkItemSummary>> {
    const capped = ids.slice(0, MAX_ROWS);
    const items = (await this.gateway.getBatch(project, capped)).map(mapSummary);
    return { items, total: ids.length, hasMore: false };
  }
}
