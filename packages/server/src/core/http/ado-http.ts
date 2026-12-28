import { AdoApiError, AdoAuthError, AppError, toErrorMessage } from '../errors';
import { authorizationHeader, type TokenProvider } from '../token/token-provider';
import {
  noTraffic,
  type TrafficObservation,
  type TrafficRecorder,
} from '../../traffic/traffic-recorder';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
export type QueryValue = string | number | boolean | undefined | null;

export interface AdoRequest {
  url: string;
  method?: HttpMethod;
  query?: Record<string, QueryValue>;
  /** JSON-serialisable body. */
  body?: unknown;
  /** Defaults to application/json. Use application/json-patch+json for work item patches. */
  contentType?: string;
  accept?: string;
  /** Override the default api-version; `null` omits it entirely. */
  apiVersion?: string | null;
  timeoutMs?: number;
  /** The caller records this request in the traffic history itself (e.g. the avatar cache). */
  untracked?: boolean;
  /** Told how many HTTP attempts were sent once the call settles (useful with `untracked`). */
  onAttempts?: (attempts: number) => void;
}

export interface AdoJsonResponse<T> {
  data: T;
  headers: Headers;
}

/** The only door to Azure DevOps. Gateways depend on this interface, not on fetch. */
export interface AdoHttp {
  json<T>(request: AdoRequest): Promise<T>;
  jsonWithHeaders<T>(request: AdoRequest): Promise<AdoJsonResponse<T>>;
  text(request: AdoRequest): Promise<string>;
  /** Returns the live Response so callers can stream bodies. Errors are already mapped. */
  raw(request: AdoRequest): Promise<Response>;
}

export interface FetchAdoHttpOptions {
  defaultApiVersion?: string;
  maxAttempts?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** Receives one observation per request: answer, failure, sizes and body fingerprints. */
  traffic?: TrafficRecorder;
  now?: () => number;
}

interface AttemptTally {
  attempts: number;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_TIMEOUT_MS = 30_000;
const RAW_TIMEOUT_MS = 120_000;

export class FetchAdoHttp implements AdoHttp {
  private readonly defaultApiVersion: string;
  private readonly maxAttempts: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly traffic: TrafficRecorder;
  private readonly now: () => number;

  constructor(
    private readonly tokens: TokenProvider,
    options: FetchAdoHttpOptions = {},
  ) {
    this.defaultApiVersion = options.defaultApiVersion ?? '7.1';
    this.maxAttempts = options.maxAttempts ?? 3;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.traffic = options.traffic ?? noTraffic;
    this.now = options.now ?? Date.now;
  }

  async json<T>(request: AdoRequest): Promise<T> {
    return (await this.jsonWithHeaders<T>(request)).data;
  }

  async jsonWithHeaders<T>(request: AdoRequest): Promise<AdoJsonResponse<T>> {
    const accept = request.accept ?? 'application/json';
    return this.observed(request, 'json', accept, async (url, note, tally) => {
      const response = await this.execute(request, url, accept, tally);
      const text = await response.text();
      note({ status: response.status, result: text });
      if (looksLikeHtml(response, text)) throw signInPageError();
      if (!text) return { data: undefined as T, headers: response.headers };
      try {
        return { data: JSON.parse(text) as T, headers: response.headers };
      } catch (error) {
        throw new AppError(
          502,
          'ADO_BAD_RESPONSE',
          'Azure DevOps returned an unreadable response.',
          undefined,
          {
            cause: error,
          },
        );
      }
    });
  }

  async text(request: AdoRequest): Promise<string> {
    const accept = request.accept ?? 'text/plain';
    return this.observed(request, 'text', accept, async (url, note, tally) => {
      const response = await this.execute(request, url, accept, tally);
      const text = await response.text();
      note({ status: response.status, result: text });
      return text;
    });
  }

  /** Streamed bodies are not buffered for fingerprinting: they are recorded as unmeasured. */
  raw(request: AdoRequest): Promise<Response> {
    const withTimeout = { timeoutMs: RAW_TIMEOUT_MS, ...request };
    const accept = request.accept ?? '*/*';
    return this.observed(withTimeout, 'raw', accept, async (url, note, tally) => {
      const response = await this.execute(withTimeout, url, accept, tally, true);
      const length = Number(response.headers.get('content-length'));
      note({
        status: response.status,
        bytes: Number.isFinite(length) && length > 0 ? length : undefined,
      });
      return response;
    });
  }

  /**
   * Runs one logical call and reports it once: as a network answer only when Azure DevOps answered with
   * a usable body, otherwise as an error (sign-in page, unreadable JSON, HTTP failure, no credential).
   * `attempts` counts the HTTP requests actually sent, retries included; 0 means none left this PC.
   */
  private async observed<R>(
    request: AdoRequest,
    kind: TrafficObservation['kind'],
    accept: string,
    run: (
      url: string,
      note: (answer: Partial<TrafficObservation>) => void,
      tally: AttemptTally,
    ) => Promise<R>,
  ): Promise<R> {
    const url = this.buildUrl(request);
    const started = this.now();
    const tally: AttemptTally = { attempts: 0 };
    let answer: Partial<TrafficObservation> = {};
    const base = (): TrafficObservation => ({
      outcome: 'network',
      kind,
      accept,
      method: request.method ?? 'GET',
      url,
      body: request.body,
      durationMs: this.now() - started,
      attempts: tally.attempts,
    });
    try {
      const result = await run(url, (value) => (answer = value), tally);
      if (!request.untracked) this.traffic.record({ ...base(), ...answer });
      return result;
    } catch (error) {
      if (!request.untracked) {
        this.traffic.record({
          ...base(),
          outcome: 'error',
          status: error instanceof AppError ? error.status : answer.status,
        });
      }
      throw error;
    } finally {
      request.onAttempts?.(tally.attempts);
    }
  }

  /**
   * The timeout normally covers the whole call including reading the body. For streamed bodies it
   * only covers the wait for response headers, so a large download is not cut off mid-transfer.
   */
  private fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs: number,
    headersOnly: boolean,
  ): Promise<Response> {
    if (!headersOnly)
      return this.fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new DOMException('The operation timed out.', 'TimeoutError')),
      timeoutMs,
    );
    return this.fetchImpl(url, { ...init, signal: controller.signal }).finally(() =>
      clearTimeout(timer),
    );
  }

  private async execute(
    request: AdoRequest,
    url: string,
    accept: string,
    tally: AttemptTally,
    streaming = false,
  ): Promise<Response> {
    const method = request.method ?? 'GET';
    let authRetried = false;

    for (let attempt = 1; ; attempt++) {
      const token = await this.tokens.getToken();
      const headers: Record<string, string> = {
        Authorization: authorizationHeader(token),
        Accept: accept,
        'X-TFS-FedAuthRedirect': 'Suppress',
        'User-Agent': 'pocket-devops',
      };
      let body: string | undefined;
      if (request.body !== undefined) {
        headers['Content-Type'] = request.contentType ?? 'application/json';
        body = JSON.stringify(request.body);
      }

      let response: Response;
      tally.attempts += 1;
      try {
        response = await this.fetchWithTimeout(
          url,
          { method, headers, body },
          request.timeoutMs ?? DEFAULT_TIMEOUT_MS,
          streaming,
        );
      } catch (error) {
        if (method === 'GET' && attempt < this.maxAttempts) {
          await this.sleep(backoff(attempt));
          continue;
        }
        throw new AppError(
          502,
          'ADO_UNREACHABLE',
          `Could not reach Azure DevOps: ${toErrorMessage(error)}`,
          'Check the host PC network connection.',
          { cause: error },
        );
      }

      if (response.status === 401 || response.status === 203) {
        await discard(response);
        if (!authRetried) {
          authRetried = true;
          this.tokens.invalidate();
          continue;
        }
        throw new AdoAuthError(
          'Azure DevOps rejected the credentials.',
          'On the host PC run: az login — then pull to refresh here.',
        );
      }

      if (
        RETRYABLE_STATUS.has(response.status) &&
        attempt < this.maxAttempts &&
        (method === 'GET' || response.status === 429)
      ) {
        const wait = retryAfterMs(response) ?? backoff(attempt);
        await discard(response);
        await this.sleep(wait);
        continue;
      }

      if (!response.ok) throw await toApiError(response);
      return response;
    }
  }

  private buildUrl({ url, query, apiVersion }: AdoRequest): string {
    const target = new URL(url);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) target.searchParams.set(key, String(value));
    }
    if (apiVersion !== null && !target.searchParams.has('api-version')) {
      target.searchParams.set('api-version', apiVersion ?? this.defaultApiVersion);
    }
    return target.toString();
  }
}

const backoff = (attempt: number): number => 250 * 2 ** (attempt - 1);

function retryAfterMs(response: Response): number | undefined {
  const seconds = Number(response.headers.get('retry-after'));
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 10) * 1000 : undefined;
}

async function discard(response: Response): Promise<void> {
  try {
    await response.arrayBuffer();
  } catch {
    // Body already consumed or connection dropped: nothing to release.
  }
}

function looksLikeHtml(response: Response, text: string): boolean {
  const type = response.headers.get('content-type') ?? '';
  return type.includes('text/html') || /^\s*<!doctype html|^\s*<html/i.test(text);
}

const signInPageError = (): AdoAuthError =>
  new AdoAuthError(
    'Azure DevOps returned a sign-in page instead of data.',
    'On the host PC run: az login — then pull to refresh here.',
  );

async function toApiError(response: Response): Promise<AdoApiError> {
  let message = `Azure DevOps request failed (${response.status}).`;
  let code: string | undefined;
  try {
    const text = await response.text();
    try {
      const parsed = JSON.parse(text) as {
        message?: string;
        typeKey?: string;
        value?: { Message?: string };
      };
      message = parsed.message ?? parsed.value?.Message ?? message;
      code = parsed.typeKey;
    } catch {
      if (text && !/^\s*</.test(text)) message = text.slice(0, 500);
    }
  } catch {
    // Keep the generic message.
  }
  return new AdoApiError(response.status, message.slice(0, 1000), code);
}
