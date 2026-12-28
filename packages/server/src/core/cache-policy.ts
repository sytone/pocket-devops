import { TtlCache } from './cache';
import type { CredentialScope } from './token/credential-scope';
import { noTraffic, type TrafficRecorder } from '../traffic/traffic-recorder';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How long one kind of Azure DevOps data may be reused, chosen by how often it really changes. */
export interface CachePolicy {
  /** Low-cardinality name, also used as the traffic log category for cache hits. */
  readonly name: string;
  readonly ttlMs: number;
  readonly maxEntries: number;
}

/**
 * Every server-side cache window in one place. Data that changes with ordinary work (work items, pull
 * requests, runs, timelines, log contents, comments) has no policy and is always fetched live; the only
 * run-related entry is the 5-second list of a run's logs below.
 */
export const CACHE_POLICIES = {
  /** The signed-in profile. Changes only when the account itself changes, which also changes the scope. */
  currentUser: { name: 'current-user', ttlMs: 6 * HOUR, maxEntries: 8 },
  /** Who is in a team. Changes when someone joins or leaves; a few hours late is harmless. */
  teamMembers: { name: 'team-members', ttlMs: 6 * HOUR, maxEntries: 500 },
  /** Everyone under a manager in Microsoft Entra ID; reorganisations are rare and Settings can reload it. */
  orgChart: { name: 'org-chart', ttlMs: 6 * HOUR, maxEntries: 20 },
  /** Profile pictures, in memory (see AvatarCache for the byte budget). Browsers revalidate with ETag. */
  avatars: { name: 'avatars', ttlMs: 24 * HOUR, maxEntries: 1000 },
  /** Project list, one project's details and its teams: rare administrative changes. */
  projects: { name: 'projects', ttlMs: 30 * MINUTE, maxEntries: 200 },
  teams: { name: 'teams', ttlMs: 30 * MINUTE, maxEntries: 200 },
  /** Work item types and states, area and iteration trees: process changes by an admin. */
  processMetadata: { name: 'process-metadata', ttlMs: 30 * MINUTE, maxEntries: 300 },
  /** Tag suggestions. Edited through this app as well, so saves invalidate the project's entry. */
  tags: { name: 'tags', ttlMs: 10 * MINUTE, maxEntries: 100 },
  /** Which repository a pull request lives in. Never changes for a given pull request. */
  pullRequestLocation: { name: 'pr-location', ttlMs: 12 * HOUR, maxEntries: 2000 },
  /** Repository list: new or renamed repos should appear soon. */
  repositories: { name: 'repositories', ttlMs: 2 * MINUTE, maxEntries: 100 },
  /** Pipeline definitions with their latest run state: short, because the state is shown. */
  pipelineDefinitions: { name: 'pipeline-definitions', ttlMs: 30_000, maxEntries: 100 },
  /** Log list of a run, reused across the requests of one log view only. */
  buildLogList: { name: 'build-log-list', ttlMs: 5_000, maxEntries: 50 },
} as const satisfies Record<string, CachePolicy>;

/**
 * A {@link TtlCache} bound to one policy and to the current credential: keys are prefixed with the
 * {@link CredentialScope} key, so data cached for one principal (or a credential Azure DevOps rejected)
 * is never served to another. Concurrent loads are coalesced and failures are never cached.
 */
export class PolicyCache<V> {
  private readonly cache: TtlCache<V>;

  constructor(
    readonly policy: CachePolicy,
    private readonly scope: CredentialScope,
    private readonly traffic: TrafficRecorder = noTraffic,
    now: () => number = Date.now,
  ) {
    this.cache = new TtlCache<V>(policy.ttlMs, policy.maxEntries, now);
  }

  async getOrLoad(key: string, loader: () => Promise<V>): Promise<V> {
    const scoped = `${await this.scope.key()}|${key}`;
    const reused = this.cache.has(scoped);
    const value = await this.cache.getOrLoad(scoped, loader);
    // Only a reuse that produced a value counts; joining a load that then fails is not a hit.
    if (reused)
      this.traffic.record({ outcome: 'hit', kind: 'cache', policy: this.policy.name, key: scoped });
    return value;
  }

  /**
   * Stores values already known from another response, resolving the credential scope once. Best effort:
   * never rejects, so callers can await it without risking the request.
   */
  async setMany(entries: Iterable<readonly [key: string, value: V]>): Promise<void> {
    let scope: string;
    try {
      scope = await this.scope.key();
    } catch {
      return; // No credential right now: simply not remembered.
    }
    for (const [key, value] of entries) this.cache.set(`${scope}|${key}`, value);
  }

  /** Forgets `key` for every credential scope. */
  invalidate(key: string): void {
    this.cache.invalidateWhere((scoped) => unscope(scoped) === key);
  }

  clear(): void {
    this.cache.clear();
  }
}

const unscope = (scoped: string): string => scoped.slice(scoped.indexOf('|') + 1);

/** Creates policy caches with the shared scope and traffic recorder, and can empty them all at once. */
export class CacheFactory {
  private readonly created: PolicyCache<unknown>[] = [];

  constructor(
    readonly scope: CredentialScope,
    readonly traffic: TrafficRecorder = noTraffic,
    private readonly now: () => number = Date.now,
  ) {}

  create<V>(policy: CachePolicy): PolicyCache<V> {
    const cache = new PolicyCache<V>(policy, this.scope, this.traffic, this.now);
    this.created.push(cache as PolicyCache<unknown>);
    return cache;
  }

  /** "Refresh saved details": drops every cached value, whatever its window. */
  clearAll(): void {
    for (const cache of this.created) cache.clear();
  }
}
