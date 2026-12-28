import { chunk } from '../../core/collections';
import type { AdoEndpoints } from '../../core/http/ado-endpoints';
import type { AdoHttp } from '../../core/http/ado-http';
import { SUMMARY_FIELDS } from './fields';
import type {
  RawBacklogItems,
  RawBacklogLevel,
  RawClassificationNode,
  RawCommentList,
  RawQueryNode,
  RawTeamIteration,
  RawUpdate,
  RawWiqlResult,
  RawWorkItem,
  RawWorkItemType,
} from './raw-types';

export interface JsonPatchOperation {
  op: 'add' | 'replace' | 'remove' | 'test';
  path: string;
  value?: unknown;
}

interface Listing<T> {
  value: T[];
}

const BATCH_SIZE = 200;
const UPDATES_PAGE = 200;
const MAX_UPDATES = 5000;
const enc = encodeURIComponent;

/** Raw Azure DevOps work item tracking calls. No mapping, no business rules. */
export class WorkItemGateway {
  constructor(
    private readonly http: AdoHttp,
    private readonly endpoints: AdoEndpoints,
  ) {}

  /** Runs a WIQL query scoped to the project and returns ordered work item ids. */
  async runWiql(project: string, query: string, top: number): Promise<RawWiqlResult> {
    return this.http.json<RawWiqlResult>({
      method: 'POST',
      url: this.endpoints.project(project, '_apis/wit/wiql'),
      query: { $top: top },
      body: { query },
    });
  }

  runSavedQuery(project: string, queryId: string, top: number): Promise<RawWiqlResult> {
    return this.http.json<RawWiqlResult>({
      url: this.endpoints.project(project, `_apis/wit/wiql/${enc(queryId)}`),
      query: { $top: top },
    });
  }

  /** Fetches work items in parallel batches while preserving the requested order. */
  async getBatch(
    project: string,
    ids: number[],
    fields: string[] = SUMMARY_FIELDS,
  ): Promise<RawWorkItem[]> {
    if (ids.length === 0) return [];
    const batches = await Promise.all(
      chunk(ids, BATCH_SIZE).map((batch) =>
        this.http.json<Listing<RawWorkItem | null>>({
          method: 'POST',
          url: this.endpoints.project(project, '_apis/wit/workitemsbatch'),
          body: { ids: batch, fields, errorPolicy: 'Omit' },
        }),
      ),
    );
    const byId = new Map<number, RawWorkItem>();
    for (const batch of batches) {
      for (const item of batch.value) if (item) byId.set(item.id, item);
    }
    return ids.map((id) => byId.get(id)).filter((item): item is RawWorkItem => item !== undefined);
  }

  getWorkItem(project: string, id: number): Promise<RawWorkItem> {
    return this.http.json<RawWorkItem>({
      url: this.endpoints.project(project, `_apis/wit/workitems/${id}`),
      query: { $expand: 'all' },
    });
  }

  getComments(project: string, id: number): Promise<RawCommentList> {
    return this.http.json<RawCommentList>({
      url: this.endpoints.project(project, `_apis/wit/workItems/${id}/comments`),
      query: { $top: 200 },
      apiVersion: '7.1-preview.4',
    });
  }

  addComment(project: string, id: number, html: string) {
    return this.http.json<{ id: number }>({
      method: 'POST',
      url: this.endpoints.project(project, `_apis/wit/workItems/${id}/comments`),
      body: { text: html },
      apiVersion: '7.1-preview.4',
    });
  }

  /** Update history is returned oldest first and has no "newest" filter, so every page is needed. */
  async getUpdates(project: string, id: number): Promise<RawUpdate[]> {
    const updates: RawUpdate[] = [];
    for (;;) {
      const page = await this.http.json<Listing<RawUpdate>>({
        url: this.endpoints.project(project, `_apis/wit/workItems/${id}/updates`),
        query: { $top: UPDATES_PAGE, $skip: updates.length },
      });
      updates.push(...page.value);
      if (page.value.length < UPDATES_PAGE || updates.length >= MAX_UPDATES) return updates;
    }
  }

  patch(project: string, id: number, operations: JsonPatchOperation[]): Promise<RawWorkItem> {
    return this.http.json<RawWorkItem>({
      method: 'PATCH',
      url: this.endpoints.project(project, `_apis/wit/workitems/${id}`),
      contentType: 'application/json-patch+json',
      body: operations,
    });
  }

  create(project: string, type: string, operations: JsonPatchOperation[]): Promise<RawWorkItem> {
    return this.http.json<RawWorkItem>({
      method: 'POST',
      url: this.endpoints.project(project, `_apis/wit/workitems/$${enc(type)}`),
      contentType: 'application/json-patch+json',
      body: operations,
    });
  }

  /** URL ADO expects inside a relation that points at another work item. */
  workItemUrl(id: number): string {
    return this.endpoints.org(`_apis/wit/workItems/${id}`);
  }

  async getTypes(project: string): Promise<RawWorkItemType[]> {
    const data = await this.http.json<Listing<RawWorkItemType>>({
      url: this.endpoints.project(project, '_apis/wit/workitemtypes'),
      timeoutMs: 60_000,
    });
    return data.value;
  }

  getClassification(project: string, kind: 'areas' | 'iterations'): Promise<RawClassificationNode> {
    return this.http.json<RawClassificationNode>({
      url: this.endpoints.project(project, `_apis/wit/classificationnodes/${kind}`),
      query: { $depth: 6 },
    });
  }

  async getTags(project: string): Promise<string[]> {
    const data = await this.http.json<Listing<{ name: string }>>({
      url: this.endpoints.project(project, '_apis/wit/tags'),
    });
    return data.value.map((tag) => tag.name);
  }

  /** Root folders when `idOrPath` is omitted, otherwise the node with its direct children. */
  async getQueries(project: string, idOrPath?: string): Promise<RawQueryNode[]> {
    if (!idOrPath) {
      const data = await this.http.json<Listing<RawQueryNode>>({
        url: this.endpoints.project(project, '_apis/wit/queries'),
        query: { $depth: 1 },
      });
      return data.value;
    }
    const node = await this.http.json<RawQueryNode>({
      url: this.endpoints.project(project, `_apis/wit/queries/${enc(idOrPath)}`),
      query: { $depth: 1 },
    });
    return node.children ?? [];
  }

  async getTeamIterations(project: string, team: string): Promise<RawTeamIteration[]> {
    const data = await this.http.json<Listing<RawTeamIteration>>({
      url: this.endpoints.project(project, `${enc(team)}/_apis/work/teamsettings/iterations`),
    });
    return data.value;
  }

  async getIterationWorkItemIds(
    project: string,
    team: string,
    iterationId: string,
  ): Promise<number[]> {
    const data = await this.http.json<RawWiqlResult>({
      url: this.endpoints.project(
        project,
        `${enc(team)}/_apis/work/teamsettings/iterations/${enc(iterationId)}/workitems`,
      ),
    });
    return (data.workItemRelations ?? []).map((relation) => relation.target.id);
  }

  async getBacklogLevels(project: string, team: string): Promise<RawBacklogLevel[]> {
    const data = await this.http.json<Listing<RawBacklogLevel>>({
      url: this.endpoints.project(project, `${enc(team)}/_apis/work/backlogs`),
    });
    return data.value;
  }

  async getBacklogWorkItemIds(project: string, team: string, levelId: string): Promise<number[]> {
    const data = await this.http.json<RawBacklogItems>({
      url: this.endpoints.project(
        project,
        `${enc(team)}/_apis/work/backlogs/${enc(levelId)}/workItems`,
      ),
    });
    return (data.workItems ?? []).map((item) => item.target.id);
  }
}
