import { createHash } from 'node:crypto';
import type { CachePolicy } from '../core/cache-policy';

export interface CachedMedia {
  body: Buffer;
  contentType: string;
  /** Strong validator for the browser, derived from the bytes. */
  etag: string;
}

export interface AvatarCacheOptions {
  /** Total bytes kept in memory; least recently used pictures are dropped first. */
  maxBytes: number;
  /** Pictures larger than this are served but not kept. */
  maxItemBytes: number;
  now?: () => number;
}

export const etagOf = (body: Buffer): string =>
  `"${createHash('sha256').update(body).digest('base64url').slice(0, 27)}"`;

/**
 * In-memory cache of profile pictures, bounded by count (from the policy) and by bytes. Concurrent
 * loads of the same picture share one upstream call; failed or uncacheable loads are not kept.
 */
export class AvatarCache {
  private readonly entries = new Map<string, { media: CachedMedia; expiresAt: number }>();
  private readonly inflight = new Map<
    string,
    Promise<{ media: CachedMedia; cacheable: boolean }>
  >();
  private bytes = 0;
  /** Bumped by clear(): loads that started earlier neither store their result nor can be joined. */
  private generation = 0;
  private readonly now: () => number;

  constructor(
    readonly policy: CachePolicy,
    private readonly options: AvatarCacheOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  /** `hit` is true when no upstream call was made for this caller (cached or joined an in-flight load). */
  async getOrLoad(
    key: string,
    load: () => Promise<{ media: CachedMedia; cacheable: boolean }>,
  ): Promise<{ media: CachedMedia; hit: boolean }> {
    const entry = this.entries.get(key);
    if (entry && entry.expiresAt > this.now()) {
      // Refresh recency for LRU eviction.
      this.entries.delete(key);
      this.entries.set(key, entry);
      return { media: entry.media, hit: true };
    }
    if (entry) this.remove(key);

    const pending = this.inflight.get(key);
    if (pending) return { media: (await pending).media, hit: true };

    const generation = this.generation;
    const loading = load();
    this.inflight.set(key, loading);
    try {
      const result = await loading;
      if (
        generation === this.generation &&
        result.cacheable &&
        result.media.body.byteLength <= this.options.maxItemBytes
      )
        this.store(key, result.media);
      return { media: result.media, hit: false };
    } finally {
      if (this.inflight.get(key) === loading) this.inflight.delete(key);
    }
  }

  get size(): { entries: number; bytes: number } {
    return { entries: this.entries.size, bytes: this.bytes };
  }

  clear(): void {
    this.generation += 1;
    this.entries.clear();
    this.inflight.clear();
    this.bytes = 0;
  }

  private store(key: string, media: CachedMedia): void {
    this.remove(key);
    this.entries.set(key, { media, expiresAt: this.now() + this.policy.ttlMs });
    this.bytes += media.body.byteLength;
    while (
      (this.bytes > this.options.maxBytes || this.entries.size > this.policy.maxEntries) &&
      this.entries.size > 0
    ) {
      this.remove(this.entries.keys().next().value!);
    }
  }

  private remove(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.bytes -= entry.media.body.byteLength;
    this.entries.delete(key);
  }
}
