import { API_HEADERS } from '@pocket/shared';

/** Everything the server can tell us when a call fails. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly hint?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isAuth(): boolean {
    return this.code === 'ACCESS_DENIED';
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

export const UNAUTHORIZED_EVENT = 'pocket:unauthorized';

type ParamValue = string | number | boolean | string[] | null | undefined;
export type QueryParams = Record<string, ParamValue>;

let activeProject: string | undefined;

/** Called by the project provider; every request after this targets that project. */
export function setActiveProject(project: string | undefined): void {
  activeProject = project;
}

/**
 * For URLs the browser loads itself (images, downloads), which cannot carry the project header:
 * adds `project=` so the gateway still targets the project that is open.
 */
export function withProjectScope(url: string): string {
  if (!activeProject) return url;
  return `${url}${url.includes('?') ? '&' : '?'}project=${encodeURIComponent(activeProject)}`;
}

export function toSearch(params?: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  params?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
  /** Skip the project header (calls that are not project scoped). */
  unscoped?: boolean;
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const parsed = (await response.json()) as {
      error?: { code?: string; message?: string; hint?: string };
    };
    const error = parsed.error;
    if (error)
      return new ApiError(
        response.status,
        error.code ?? 'ERROR',
        error.message ?? 'Request failed.',
        error.hint,
      );
  } catch {
    // Not JSON (proxy error page, etc.); fall through to the generic message.
  }
  return new ApiError(response.status, 'ERROR', `The server answered ${response.status}.`);
}

/** The single way the web app talks to the local gateway. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (activeProject && !options.unscoped) headers[API_HEADERS.project] = activeProject;
  if (method !== 'GET') headers[API_HEADERS.csrf] = '1';
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${path}${toSearch(options.params)}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: 'same-origin',
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      0,
      'NETWORK',
      'Cannot reach the Pocket DevOps server.',
      'Check the host PC is awake and this phone is on the same network.',
    );
  }

  if (!response.ok) {
    const error = await toApiError(response);
    if (error.isAuth) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, params?: QueryParams, signal?: AbortSignal) =>
    request<T>(path, { params, signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body ?? {} }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', body: body ?? {} }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body: body ?? {} }),
};
