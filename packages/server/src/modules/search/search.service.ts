import type {
  CodeSearchHit,
  CodeSearchResult,
  CodeSearchSnippet,
  Page,
  WorkItemListParams,
  WorkItemSearchHit,
  WorkItemSearchResult,
  WorkItemSummary,
} from '@pocket/shared';
import { mapLimit } from '../../core/collections';
import { AdoAuthError, AppError } from '../../core/errors';
import { looksBinary, readCapped } from '../../core/stream-utils';
import type { WorkItemLookup } from '../workitems/linked-work-items';
import type { RawCodeSearchResult, RawWorkItemSearchResult, SearchGateway } from './search.gateway';
import { parseHighlight, snippetsFromMatches, type RawContentMatch } from './snippets';

/** Reads git blobs by id; satisfied by the git gateway. */
export interface BlobReader {
  openBlob(project: string, repo: string, objectId: string): Promise<Response>;
}

/** Work item lookups plus the title search used when the search index is unavailable. */
export interface WorkItemFinder extends WorkItemLookup {
  list(project: string, params: WorkItemListParams): Promise<Page<WorkItemSummary>>;
}

const SNIPPETS_PER_FILE = 3;
const SNIPPET_BLOB_BYTES = 400 * 1024;
const SNIPPET_CONCURRENCY = 6;

interface SearchParams {
  q: string;
  limit: number;
  offset: number;
}

export class SearchService {
  constructor(
    private readonly gateway: SearchGateway,
    private readonly workItems: WorkItemFinder,
    private readonly blobs: BlobReader,
  ) {}

  // --- code -------------------------------------------------------------------------------------

  async searchCode(
    project: string,
    params: SearchParams & { repo?: string },
  ): Promise<CodeSearchResult> {
    const response = await this.gateway.searchCode(
      project,
      { text: params.q, skip: params.offset, top: params.limit },
      params.repo,
    );
    const hits = await mapLimit(response.results, SNIPPET_CONCURRENCY, (raw) =>
      this.toCodeHit(project, raw),
    );
    const consumed = params.offset + response.results.length;
    const hasMore = consumed < response.count && response.results.length > 0;
    return { total: response.count, hits, hasMore, nextOffset: hasMore ? consumed : undefined };
  }

  private async toCodeHit(project: string, raw: RawCodeSearchResult): Promise<CodeSearchHit> {
    const matches = raw.matches?.content ?? [];
    return {
      repo: { id: raw.repository.id, name: raw.repository.name },
      path: raw.path,
      fileName: raw.fileName,
      branch: raw.versions?.[0]?.branchName,
      matchCount: matches.length,
      snippets: await this.snippetsFor(project, raw, matches),
    };
  }

  /** The index reports offsets but no text, so read the blob. A failure just means no preview. */
  private async snippetsFor(
    project: string,
    raw: RawCodeSearchResult,
    matches: RawContentMatch[],
  ): Promise<CodeSearchSnippet[]> {
    if (!raw.contentId || matches.length === 0) return [];
    try {
      const { bytes } = await readCapped(
        await this.blobs.openBlob(project, raw.repository.id, raw.contentId),
        SNIPPET_BLOB_BYTES,
      );
      if (looksBinary(bytes)) return [];
      return snippetsFromMatches(bytes.toString('utf8'), matches, SNIPPETS_PER_FILE);
    } catch {
      return [];
    }
  }

  // --- work items ---------------------------------------------------------------------------------

  async searchWorkItems(project: string, params: SearchParams): Promise<WorkItemSearchResult> {
    try {
      return await this.searchWorkItemIndex(project, params);
    } catch (error) {
      if (!(error instanceof AppError) || error instanceof AdoAuthError) throw error;
      return this.searchWorkItemTitles(project, params);
    }
  }

  private async searchWorkItemIndex(
    project: string,
    params: SearchParams,
  ): Promise<WorkItemSearchResult> {
    const response = await this.gateway.searchWorkItems(project, {
      text: params.q,
      skip: params.offset,
      top: params.limit,
    });
    const ids = response.results.map(idOf).filter((id): id is number => id !== undefined);
    const byId = new Map(
      (await this.workItems.summaries(project, ids)).map((item) => [item.id, item] as const),
    );

    const hits: WorkItemSearchHit[] = [];
    for (const raw of response.results) {
      const id = idOf(raw);
      const item = id === undefined ? undefined : byId.get(id);
      if (item) hits.push({ item, highlight: bestHighlight(raw) });
    }
    const consumed = params.offset + response.results.length;
    const hasMore = consumed < response.count && response.results.length > 0;
    return {
      total: response.count,
      hits,
      hasMore,
      nextOffset: hasMore ? consumed : undefined,
      usedFallback: false,
    };
  }

  private async searchWorkItemTitles(
    project: string,
    params: SearchParams,
  ): Promise<WorkItemSearchResult> {
    const page = await this.workItems.list(project, {
      scope: 'all',
      stateFilter: 'all',
      sort: 'changed',
      q: params.q,
      limit: params.limit,
      offset: params.offset,
    });
    return {
      total: page.total ?? page.items.length,
      hits: page.items.map((item) => ({ item })),
      hasMore: page.hasMore,
      nextOffset: page.nextOffset,
      usedFallback: true,
    };
  }
}

function idOf(raw: RawWorkItemSearchResult): number | undefined {
  const id = Number(raw.fields['system.id']);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** The title is already on screen, so prefer an excerpt from the body or discussion. */
function bestHighlight(raw: RawWorkItemSearchResult) {
  const hit = raw.hits?.find(
    (entry) => entry.fieldReferenceName !== 'system.title' && entry.highlights[0],
  );
  const markup = hit?.highlights[0];
  return markup ? parseHighlight(markup) : undefined;
}
