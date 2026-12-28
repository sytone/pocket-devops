import { AppError, DirectoryError } from '../errors';
import { authorizationHeader, type TokenProvider } from '../token/token-provider';

/** The only place directory requests may go. Links Microsoft Graph returns must stay under it. */
export const GRAPH_API_BASE = 'https://graph.microsoft.com/v1.0/';

/** Reads from Microsoft Graph. `target` is a path under {@link GRAPH_API_BASE} or a link Graph returned. */
export interface GraphClient {
  get<T>(target: string): Promise<T>;
}

export interface GraphClientOptions {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** Attempts per request, counting retries after throttling (default 3). */
  maxAttempts?: number;
  timeoutMs?: number;
  /** Longest wait honoured from Retry-After (default 10 s). */
  maxRetryAfterMs?: number;
}

const RETRYABLE = new Set([429, 502, 503, 504]);

/**
 * Microsoft Graph over fetch, with its own credentials: tokens for Graph never go to Azure DevOps and
 * Azure DevOps credentials never go here. Throttling is retried after the advertised delay; a rejected
 * token is refreshed once. Errors carry fixed messages, never URLs, tokens or response bodies.
 */
export class FetchGraphClient implements GraphClient {
  private readonly fetchFn: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly maxAttempts: number;
  private readonly timeoutMs: number;
  private readonly maxRetryAfterMs: number;

  constructor(
    private readonly tokens: TokenProvider,
    options: GraphClientOptions = {},
  ) {
    this.fetchFn = options.fetch ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.maxAttempts = options.maxAttempts ?? 3;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 10_000;
  }

  async get<T>(target: string): Promise<T> {
    const url = /^[a-z][a-z0-9+.-]*:/i.test(target) ? target : GRAPH_API_BASE + target;
    if (!url.startsWith(GRAPH_API_BASE))
      throw new DirectoryError('Microsoft Graph returned a link outside its API.');

    let refreshed = false;
    for (let attempt = 1; ; attempt++) {
      const response = await this.send(url);
      if (response.ok) {
        try {
          return (await response.json()) as T;
        } catch (error) {
          throw new DirectoryError(
            'Microsoft Graph returned an unreadable answer.',
            undefined,
            502,
            {
              cause: error,
            },
          );
        }
      }
      if (response.status === 401 && !refreshed) {
        refreshed = true;
        this.tokens.invalidate();
        continue;
      }
      if (RETRYABLE.has(response.status) && attempt < this.maxAttempts) {
        await this.sleep(this.retryDelay(response, attempt));
        continue;
      }
      throw failure(response.status);
    }
  }

  private async send(url: string): Promise<Response> {
    let token;
    try {
      token = await this.tokens.getToken();
    } catch (error) {
      const hint = error instanceof AppError ? error.hint : undefined;
      throw new DirectoryError(
        'Could not get a Microsoft Graph token from the Azure CLI.',
        hint ?? 'On the host PC run: az login',
        502,
        { cause: error },
      );
    }
    try {
      return await this.fetchFn(url, {
        headers: { Authorization: authorizationHeader(token), Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new DirectoryError('Microsoft Graph could not be reached.', undefined, 502, {
        cause: error,
      });
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const seconds = Number(response.headers.get('retry-after'));
    const advertised =
      response.headers.has('retry-after') && Number.isFinite(seconds) && seconds >= 0
        ? seconds * 1000
        : 500 * 2 ** attempt;
    return Math.min(advertised, this.maxRetryAfterMs);
  }
}

function failure(status: number): DirectoryError {
  if (status === 404)
    return new DirectoryError('That person was not found in the directory.', undefined, 404);
  if (status === 401 || status === 403)
    return new DirectoryError(
      'The directory did not allow reading the org chart.',
      'Your Azure CLI sign-in needs permission to read users and their reports in Microsoft Entra ID.',
    );
  if (status === 429)
    return new DirectoryError('Microsoft Graph is throttling requests; try again shortly.');
  return new DirectoryError(`Microsoft Graph answered ${status}.`);
}
