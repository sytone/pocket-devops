import type { AdoEndpoints } from '../../core/http/ado-endpoints';
import type { AdoHttp } from '../../core/http/ado-http';
import type { RawContentMatch } from './snippets';

export interface RawCodeSearchResult {
  fileName: string;
  path: string;
  matches?: { content?: RawContentMatch[] };
  repository: { id: string; name: string };
  versions?: { branchName?: string }[];
  contentId?: string;
}

export interface RawCodeSearchResponse {
  count: number;
  results: RawCodeSearchResult[];
}

export interface RawWorkItemSearchResult {
  fields: Record<string, string>;
  hits?: { fieldReferenceName: string; highlights: string[] }[];
}

export interface RawWorkItemSearchResponse {
  count: number;
  results: RawWorkItemSearchResult[];
}

export interface SearchPage {
  text: string;
  skip: number;
  top: number;
}

/** Raw Azure DevOps Search calls (almsearch). No mapping, no business rules. */
export class SearchGateway {
  constructor(
    private readonly http: AdoHttp,
    private readonly endpoints: AdoEndpoints,
  ) {}

  searchCode(project: string, page: SearchPage, repo?: string): Promise<RawCodeSearchResponse> {
    return this.http.json<RawCodeSearchResponse>({
      method: 'POST',
      url: this.endpoints.search(project, 'codesearchresults'),
      body: {
        searchText: page.text,
        $skip: page.skip,
        $top: page.top,
        filters: { Project: [project], ...(repo ? { Repository: [repo] } : {}) },
        includeFacets: false,
      },
    });
  }

  searchWorkItems(project: string, page: SearchPage): Promise<RawWorkItemSearchResponse> {
    return this.http.json<RawWorkItemSearchResponse>({
      method: 'POST',
      url: this.endpoints.search(project, 'workitemsearchresults'),
      body: {
        searchText: page.text,
        $skip: page.skip,
        $top: page.top,
        filters: { 'System.TeamProject': [project] },
        includeFacets: false,
      },
    });
  }
}
