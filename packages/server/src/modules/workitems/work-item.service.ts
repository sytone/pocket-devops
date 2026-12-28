import {
  textToHtml,
  type CreateWorkItemInput,
  type Page,
  type UpdateWorkItemInput,
  type WorkItemComment,
  type WorkItemDetail,
  type WorkItemListParams,
  type WorkItemSummary,
  type WorkItemUpdate,
} from '@pocket/shared';
import { ValidationError } from '../../core/errors';
import type { WebLinks } from '../../core/http/web-links';
import { EFFORT_FIELDS } from './fields';
import { toCreateOperations, toPatchOperations } from './work-item-patch';
import type { WorkItemMetadataService } from './work-item-metadata.service';
import type { WorkItemGateway } from './work-item.gateway';
import { mapComment, mapUpdate } from './mapping/history';
import { relatedWorkItemIds } from './mapping/relations';
import { mapDetail, mapSummary } from './work-item.mapper';
import { buildWorkItemWiql } from './wiql-builder';

/** WIQL stops being useful (and Azure DevOps starts refusing) beyond this many rows. */
const MAX_WIQL_ROWS = 20_000;
const MAX_HISTORY_ENTRIES = 100;

export class WorkItemService {
  constructor(
    private readonly gateway: WorkItemGateway,
    private readonly metadata: WorkItemMetadataService,
    private readonly links: WebLinks,
  ) {}

  async list(project: string, params: WorkItemListParams): Promise<Page<WorkItemSummary>> {
    const closedStates = await this.metadata.getClosedStates(project);
    const wiql = buildWorkItemWiql(params, { closedStates });
    const wanted = Math.min(params.offset + params.limit + 1, MAX_WIQL_ROWS);
    const result = await this.gateway.runWiql(project, wiql, wanted);
    const ids = (result.workItems ?? []).map((item) => item.id);
    return this.pageOf(project, ids, params.offset, params.limit);
  }

  /** Hydrates one page of an ordered id list. */
  async pageOf(
    project: string,
    ids: number[],
    offset: number,
    limit: number,
  ): Promise<Page<WorkItemSummary>> {
    const pageIds = ids.slice(offset, offset + limit);
    const items = (await this.gateway.getBatch(project, pageIds)).map(mapSummary);
    const hasMore = ids.length > offset + limit;
    return { items, hasMore, nextOffset: hasMore ? offset + limit : undefined };
  }

  async summaries(project: string, ids: number[]): Promise<WorkItemSummary[]> {
    return (await this.gateway.getBatch(project, ids)).map(mapSummary);
  }

  async getDetail(project: string, id: number): Promise<WorkItemDetail> {
    const raw = await this.gateway.getWorkItem(project, id);
    const relatedIds = relatedWorkItemIds(raw.relations);
    const related = new Map(
      (await this.gateway.getBatch(project, relatedIds)).map(
        (item) => [item.id, mapSummary(item)] as const,
      ),
    );
    return mapDetail(raw, related, this.links.workItem(project, id));
  }

  async getComments(project: string, id: number): Promise<WorkItemComment[]> {
    const data = await this.gateway.getComments(project, id);
    return data.comments
      .filter((comment) => !comment.isDeleted)
      .map(mapComment)
      .sort((a, b) => a.createdDate.localeCompare(b.createdDate));
  }

  async addComment(project: string, id: number, text: string): Promise<WorkItemComment[]> {
    await this.gateway.addComment(project, id, textToHtml(text));
    return this.getComments(project, id);
  }

  async getHistory(project: string, id: number): Promise<WorkItemUpdate[]> {
    const updates = await this.gateway.getUpdates(project, id);
    return updates
      .map(mapUpdate)
      .filter(
        (update) =>
          update.changes.length > 0 ||
          update.relationsAdded.length > 0 ||
          update.relationsRemoved.length > 0,
      )
      .sort((a, b) => b.rev - a.rev)
      .slice(0, MAX_HISTORY_ENTRIES);
  }

  async update(project: string, id: number, input: UpdateWorkItemInput): Promise<WorkItemDetail> {
    const effortField =
      input.effort === undefined ? undefined : await this.resolveEffortField(project, id);
    const operations = toPatchOperations(input, { effortField });
    if (operations.length === 0) throw new ValidationError('Nothing to update.');
    await this.gateway.patch(project, id, operations);
    if (input.tags !== undefined) this.metadata.forgetTags(project);
    return this.getDetail(project, id);
  }

  async create(project: string, input: CreateWorkItemInput): Promise<WorkItemDetail> {
    const { type, parentId, ...rest } = input;
    const operations = toCreateOperations(rest, {
      parentUrl: parentId ? this.gateway.workItemUrl(parentId) : undefined,
    });
    const created = await this.gateway.create(project, type, operations);
    if (input.tags?.length) this.metadata.forgetTags(project);
    return this.getDetail(project, created.id);
  }

  /** Which of StoryPoints / Effort / Size this item actually carries. */
  private async resolveEffortField(project: string, id: number): Promise<string> {
    const [item] = await this.gateway.getBatch(project, [id], EFFORT_FIELDS);
    return EFFORT_FIELDS.find((name) => item?.fields[name] !== undefined) ?? EFFORT_FIELDS[0]!;
  }
}
