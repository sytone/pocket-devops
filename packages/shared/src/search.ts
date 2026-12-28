import type { RepoRef } from './common';
import type { WorkItemSummary } from './workitems';

/** Text plus the character ranges ([start, end), UTF-16 units) that matched the query. */
export interface HighlightedText {
  text: string;
  ranges: [number, number][];
}

export interface CodeSearchSnippet extends HighlightedText {
  /** 1-based line number. */
  line: number;
}

export interface CodeSearchHit {
  repo: RepoRef;
  path: string;
  fileName: string;
  branch?: string;
  matchCount: number;
  snippets: CodeSearchSnippet[];
}

export interface CodeSearchResult {
  total: number;
  hits: CodeSearchHit[];
  hasMore: boolean;
  nextOffset?: number;
}

export interface WorkItemSearchHit {
  item: WorkItemSummary;
  /** Best matching excerpt, when the search service returned one. */
  highlight?: HighlightedText;
}

export interface WorkItemSearchResult {
  total: number;
  hits: WorkItemSearchHit[];
  hasMore: boolean;
  nextOffset?: number;
  /** True when the search index was unavailable and titles were matched instead. */
  usedFallback: boolean;
}
