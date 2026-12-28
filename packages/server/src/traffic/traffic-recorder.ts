/**
 * What the HTTP client and caches report about each Azure DevOps request. The raw `url`, `body`, `key` and
 * `result` are only read to compute opaque fingerprints and a coarse category; they are never stored.
 */
export interface TrafficObservation {
  /** `network`: an answer from Azure DevOps. `hit`: served from a cache. `error`: the call failed. */
  outcome: 'network' | 'hit' | 'error';
  /** How the response was consumed. `cache` is a server-side policy cache hit. */
  kind: 'json' | 'text' | 'raw' | 'avatar' | 'cache';
  method?: string;
  /** Requested representation; part of the request fingerprint with `kind`. */
  accept?: string;
  /** Final request URL including the query string. */
  url?: string;
  /** Request body (POST queries such as WIQL or search), fingerprinted as part of the request. */
  body?: unknown;
  /** Cache hits: the policy name and the (credential-scoped) cache key. */
  policy?: string;
  key?: string;
  status?: number;
  /** Response size in bytes, when known. */
  bytes?: number;
  durationMs?: number;
  /** HTTP attempts sent, retries included; 0 when the call failed before reaching Azure DevOps. */
  attempts?: number;
  /** Response body. Undefined means "not measured" (streamed or too large), not "empty". */
  result?: string | Uint8Array;
}

/** Sink for observations. Must be cheap and must never throw into a request. */
export interface TrafficRecorder {
  record(observation: TrafficObservation): void;
  close(): Promise<void>;
}

export const noTraffic: TrafficRecorder = {
  record() {},
  async close() {},
};
