/** Primitives and envelopes shared by every API area. */

export interface IdentityRef {
  id: string;
  displayName: string;
  /** Usually the email / UPN. */
  uniqueName: string;
  /** Same-origin URL (served through the media proxy) or undefined. */
  imageUrl?: string;
}

/** Offset based page. `total` is present when the server knows it cheaply. */
export interface Page<T> {
  items: T[];
  total?: number;
  hasMore: boolean;
  nextOffset?: number;
}

/** Continuation-token based page (build APIs). */
export interface TokenPage<T> {
  items: T[];
  hasMore: boolean;
  continuationToken?: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    status: number;
    /** Actionable advice, e.g. the `az login` command to run. */
    hint?: string;
  };
}

/** Semantic tone used by the UI to colour status chips consistently. */
export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'running' | 'neutral';

export interface RepoRef {
  id: string;
  name: string;
}

export const API_HEADERS = {
  /** Selects the Azure DevOps project for the request. */
  project: 'x-ado-project',
  /** Anti-CSRF marker required on every mutating request. */
  csrf: 'x-pocket-request',
} as const;
