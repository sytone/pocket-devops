import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { appendFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { categorize } from './categorize';
import type { TrafficObservation, TrafficRecorder } from './traffic-recorder';

/** One line of the traffic history. Short keys keep the file small; see docs in README. */
export interface TrafficRecord {
  v: 1;
  /** Epoch milliseconds. */
  t: number;
  o: 'net' | 'hit' | 'err';
  k: TrafficObservation['kind'];
  /** Low-cardinality category, e.g. `ado:wit/workitems` or `cache:team-members`. */
  c: string;
  /**
   * Keyed fingerprint of the request (kind, Accept, method, full URL with query, body). Cache-policy hits
   * (k: 'cache') fingerprint the policy's own key instead, so they never match a network request.
   */
  rq: string;
  /** Keyed fingerprint of the response body; absent when not measured. */
  rs?: string;
  s?: number;
  b?: number;
  ms?: number;
  /**
   * HTTP attempts actually sent to Azure DevOps for this call, retries included. 0 means it failed
   * locally (e.g. no credential) and never reached Azure DevOps. Absent on cache hits.
   */
  a?: number;
}

export const TRAFFIC_DIR = 'traffic';
export const TRAFFIC_FILE = 'traffic.jsonl';
const KEY_FILE = 'fingerprint.key';
/** Bodies larger than this are counted but not fingerprinted, to keep recording cheap. */
const MAX_FINGERPRINT_BYTES = 8 * 1024 * 1024;

export interface FileTrafficLogOptions {
  /** Upper bound for all history files together. */
  maxBytes: number;
  /** Number of files the history rotates through (the current one plus older ones). */
  files?: number;
  flushIntervalMs?: number;
  now?: () => number;
  /** Told when writing starts failing (once per failure streak). Recording itself never throws. */
  onError?: (message: string) => void;
}

/** History file names, oldest first. */
export function trafficFiles(dir: string, files: number): string[] {
  const names = [TRAFFIC_FILE];
  for (let n = 1; n < files; n++) names.push(`traffic.${n}.jsonl`);
  return names.map((name) => join(dir, name)).reverse();
}

/**
 * Local-only, bounded history of Azure DevOps traffic in `<DATA_DIR>/traffic`. Each line holds opaque
 * HMAC fingerprints (keyed by a random secret kept next to the log, so they are stable across restarts
 * but meaningless elsewhere) and a coarse category. URLs, ids, names, bodies and headers are never
 * written. Lines are buffered and appended asynchronously; when the current file reaches its share of
 * the budget it is rotated, and the oldest file is deleted.
 */
export class FileTrafficLog implements TrafficRecorder {
  private readonly dir: string;
  private readonly key: Buffer;
  private readonly files: number;
  private readonly perFileBytes: number;
  private readonly flushIntervalMs: number;
  private readonly now: () => number;
  private pending: string[] = [];
  private currentBytes: number;
  private timer?: NodeJS.Timeout;
  private writing: Promise<void> = Promise.resolve();
  private failing = false;
  private readonly onError: (message: string) => void;
  /** Lines lost because the disk refused them; recording never fails a request. */
  dropped = 0;

  constructor(dataDir: string, options: FileTrafficLogOptions) {
    this.dir = join(dataDir, TRAFFIC_DIR);
    mkdirSync(this.dir, { recursive: true });
    this.key = loadOrCreateKey(join(this.dir, KEY_FILE));
    this.files = Math.max(2, options.files ?? 4);
    this.perFileBytes = Math.max(4096, Math.floor(options.maxBytes / this.files));
    this.flushIntervalMs = options.flushIntervalMs ?? 5000;
    this.now = options.now ?? Date.now;
    this.onError = options.onError ?? (() => {});
    const current = join(this.dir, TRAFFIC_FILE);
    this.currentBytes = existsSync(current) ? statSync(current).size : 0;
  }

  record(observation: TrafficObservation): void {
    try {
      this.pending.push(JSON.stringify(this.toRecord(observation)));
    } catch {
      this.dropped += 1;
      return;
    }
    if (this.pending.length >= 200) void this.flush();
    else if (!this.timer) {
      this.timer = setTimeout(() => void this.flush(), this.flushIntervalMs);
      this.timer.unref();
    }
  }

  /** Writes buffered lines. Calls are serialised, so lines never interleave. */
  flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    const lines = this.pending;
    this.pending = [];
    if (lines.length === 0) return this.writing;
    this.writing = this.writing.then(() => this.write(lines));
    return this.writing;
  }

  close(): Promise<void> {
    return this.flush();
  }

  private async write(lines: string[]): Promise<void> {
    const text = `${lines.join('\n')}\n`;
    const size = Buffer.byteLength(text);
    try {
      if (this.currentBytes > 0 && this.currentBytes + size > this.perFileBytes)
        await this.rotate();
      await appendFile(join(this.dir, TRAFFIC_FILE), text, { mode: 0o600 });
      this.currentBytes += size;
      this.failing = false;
    } catch (error) {
      this.dropped += lines.length;
      if (!this.failing) {
        this.failing = true;
        this.onError(
          `Traffic history could not be written (${error instanceof Error ? error.message : String(error)}); lines are being dropped.`,
        );
      }
    }
  }

  private async rotate(): Promise<void> {
    const names = trafficFiles(this.dir, this.files);
    await rm(names[0]!, { force: true });
    for (let i = 1; i < names.length; i++) {
      if (existsSync(names[i]!)) await rename(names[i]!, names[i - 1]!);
    }
    this.currentBytes = 0;
  }

  private fingerprint(...parts: (string | Uint8Array)[]): string {
    const hmac = createHmac('sha256', this.key);
    for (const part of parts) hmac.update(part).update('\0');
    return hmac.digest('hex').slice(0, 16);
  }

  private toRecord(o: TrafficObservation): TrafficRecord {
    const isCache = o.kind === 'cache';
    const rq = isCache
      ? this.fingerprint('cache', o.policy ?? '', o.key ?? '')
      : this.fingerprint(
          o.kind,
          o.accept ?? '',
          (o.method ?? 'GET').toUpperCase(),
          o.url ?? '',
          o.body === undefined ? '' : JSON.stringify(o.body),
        );
    const record: TrafficRecord = {
      v: 1,
      t: this.now(),
      o: o.outcome === 'network' ? 'net' : o.outcome === 'hit' ? 'hit' : 'err',
      k: o.kind,
      c: isCache ? `cache:${o.policy ?? 'unknown'}` : categorize(o.url),
      rq,
    };
    if (
      o.outcome === 'network' &&
      o.result !== undefined &&
      byteSize(o.result) <= MAX_FINGERPRINT_BYTES
    )
      record.rs = this.fingerprint(o.result);
    if (o.status !== undefined) record.s = o.status;
    const bytes = o.bytes ?? (o.result === undefined ? undefined : byteSize(o.result));
    if (bytes !== undefined) record.b = bytes;
    if (o.durationMs !== undefined) record.ms = Math.round(o.durationMs);
    if (o.attempts !== undefined) record.a = o.attempts;
    return record;
  }
}

const byteSize = (value: string | Uint8Array): number =>
  typeof value === 'string' ? Buffer.byteLength(value) : value.byteLength;

function loadOrCreateKey(path: string): Buffer {
  if (existsSync(path)) {
    const text = readFileSync(path, 'utf8').trim();
    if (/^[0-9a-f]{64}$/.test(text)) return Buffer.from(text, 'hex');
  }
  const key = randomBytes(32);
  writeFileSync(path, key.toString('hex'), { mode: 0o600 });
  return key;
}
