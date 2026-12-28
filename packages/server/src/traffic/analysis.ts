import type { TrafficRecord } from './file-traffic-log';

export interface RequestStats {
  /** Request fingerprint (opaque). */
  request: string;
  category: string;
  kind: string;
  calls: number;
  network: number;
  hits: number;
  /** Logical calls that reached Azure DevOps and failed (HTTP error, sign-in page, unreadable body). */
  errors: number;
  /** Calls that failed before any request left this PC (e.g. no credential); not Azure DevOps traffic. */
  localFailures: number;
  /** HTTP requests actually sent, retries included (where recorded). */
  attempts: number;
  /** Network answers whose body was not fingerprinted (streamed or very large). */
  unmeasured: number;
  bytes: number;
  firstSeen: number;
  lastSeen: number;
  /** Distinct response fingerprints among measured network answers. */
  distinctResults: number;
  /** How many times consecutive measured answers differed. */
  changes: number;
  /** Measured network answers: the evidence behind `changes`. */
  measured: number;
  /** First to last measured answer that was identical to the one before it, longest stretch, in ms. */
  longestUnchangedMs: number;
}

export interface CategoryStats {
  category: string;
  calls: number;
  network: number;
  hits: number;
  errors: number;
  localFailures: number;
  attempts: number;
  bytes: number;
  requests: number;
  /** Requests with at least two measured answers, all identical. */
  stable: number;
  /** Requests with at least two measured answers that changed at least once. */
  changing: number;
}

export interface TrafficReport {
  lines: number;
  malformed: number;
  from?: number;
  to?: number;
  /**
   * Upstream totals exclude policy-cache reuses; hits counts only avatar cache hits (same request
   * namespace), policyReuses the separate server cache reuses.
   */
  totals: {
    network: number;
    errors: number;
    localFailures: number;
    attempts: number;
    hits: number;
    bytes: number;
    policyReuses: number;
  };
  categories: CategoryStats[];
  requests: RequestStats[];
}

/** Parses one history line; undefined for blank, malformed, truncated or unknown-version lines. */
export function parseRecord(line: string): TrafficRecord | undefined {
  if (!line.trim()) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return undefined;
  }
  const r = value as Partial<TrafficRecord> | null;
  if (
    !r ||
    r.v !== 1 ||
    !isCount(r.t, MAX_TIME) ||
    !KINDS.has(r.k as string) ||
    (r.o !== 'net' && r.o !== 'hit' && r.o !== 'err') ||
    typeof r.c !== 'string' ||
    typeof r.rq !== 'string' ||
    typeof r.k !== 'string'
  )
    return undefined;
  if (r.rs !== undefined && typeof r.rs !== 'string') return undefined;
  if (r.s !== undefined && !isCount(r.s, 999)) return undefined;
  if (r.b !== undefined && !isCount(r.b, MAX_BYTES)) return undefined;
  if (r.ms !== undefined && !isCount(r.ms, MAX_TIME)) return undefined;
  if (r.a !== undefined && !(Number.isInteger(r.a) && isCount(r.a, MAX_ATTEMPTS))) return undefined;
  return r as TrafficRecord;
}

/** Latest time a JavaScript Date can represent; anything beyond is corrupt. */
const MAX_TIME = 8.64e15;
const MAX_BYTES = 1e13;
const MAX_ATTEMPTS = 100;
const KINDS = new Set(['json', 'text', 'raw', 'avatar', 'cache']);
const isCount = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;

/** Server-side policy caches (`cache:<policy>`) reuse service results, not individual requests. */
export const isPolicyCategory = (category: string): boolean => category.startsWith('cache:');

/** Aggregates history lines (in any order) into per-request and per-category statistics. */
export function analyzeTraffic(lines: Iterable<string>): TrafficReport {
  const records: TrafficRecord[] = [];
  let count = 0;
  let malformed = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    count += 1;
    const record = parseRecord(line);
    if (record) records.push(record);
    else malformed += 1;
  }
  records.sort((a, b) => a.t - b.t);

  const byRequest = new Map<string, TrafficRecord[]>();
  for (const record of records) {
    const list = byRequest.get(record.rq);
    if (list) list.push(record);
    else byRequest.set(record.rq, [record]);
  }

  const requests = [...byRequest.entries()].map(([request, list]) => requestStats(request, list));
  const categories = new Map<string, CategoryStats>();
  for (const stats of requests) {
    const c = categories.get(stats.category) ?? {
      category: stats.category,
      calls: 0,
      network: 0,
      hits: 0,
      errors: 0,
      localFailures: 0,
      attempts: 0,
      bytes: 0,
      requests: 0,
      stable: 0,
      changing: 0,
    };
    c.calls += stats.calls;
    c.network += stats.network;
    c.hits += stats.hits;
    c.errors += stats.errors;
    c.localFailures += stats.localFailures;
    c.attempts += stats.attempts;
    c.bytes += stats.bytes;
    c.requests += 1;
    if (stats.measured >= 2 && stats.changes === 0) c.stable += 1;
    if (stats.changes > 0) c.changing += 1;
    categories.set(stats.category, c);
  }

  const upstream = requests.filter((s) => !isPolicyCategory(s.category));
  const sum = (list: RequestStats[], pick: (s: RequestStats) => number) =>
    list.reduce((t, s) => t + pick(s), 0);
  return {
    lines: count,
    malformed,
    from: records[0]?.t,
    to: records.at(-1)?.t,
    totals: {
      network: sum(upstream, (s) => s.network),
      errors: sum(upstream, (s) => s.errors),
      localFailures: sum(upstream, (s) => s.localFailures),
      attempts: sum(upstream, (s) => s.attempts),
      hits: sum(upstream, (s) => s.hits),
      bytes: sum(upstream, (s) => s.bytes),
      policyReuses: sum(
        requests.filter((s) => isPolicyCategory(s.category)),
        (s) => s.hits,
      ),
    },
    categories: [...categories.values()].sort((a, b) => b.calls - a.calls),
    requests: requests.sort((a, b) => b.network - a.network || b.calls - a.calls),
  };
}

function requestStats(request: string, list: TrafficRecord[]): RequestStats {
  const first = list[0]!;
  const stats: RequestStats = {
    request,
    category: first.c,
    kind: first.k,
    calls: list.length,
    network: 0,
    hits: 0,
    errors: 0,
    localFailures: 0,
    attempts: 0,
    unmeasured: 0,
    bytes: 0,
    firstSeen: first.t,
    lastSeen: list.at(-1)!.t,
    distinctResults: 0,
    changes: 0,
    measured: 0,
    longestUnchangedMs: 0,
  };
  const results = new Set<string>();
  let previous: string | undefined;
  let runStart = 0;
  for (const record of list) {
    stats.attempts += record.a ?? 0;
    if (record.o === 'hit') stats.hits += 1;
    else if (record.o === 'err') {
      if (record.a === 0) stats.localFailures += 1;
      else stats.errors += 1;
    } else {
      stats.network += 1;
      stats.bytes += record.b ?? 0;
      if (record.rs === undefined) {
        stats.unmeasured += 1;
        continue;
      }
      stats.measured += 1;
      results.add(record.rs);
      if (previous === undefined || record.rs !== previous) {
        if (previous !== undefined) stats.changes += 1;
        previous = record.rs;
        runStart = record.t;
      } else {
        stats.longestUnchangedMs = Math.max(stats.longestUnchangedMs, record.t - runStart);
      }
    }
  }
  stats.distinctResults = results.size;
  return stats;
}

/** Plain-language reading of one request's history. One answer proves nothing about stability. */
export function verdict(stats: RequestStats): string {
  if (stats.measured < 2) {
    if (stats.network > 0 && stats.measured === 0) return 'not measured (streamed or large)';
    return 'not enough answers to judge';
  }
  if (stats.changes === 0)
    return `unchanged in ${stats.measured} answers over ${formatDuration(stats.longestUnchangedMs)}`;
  return `changed ${stats.changes}× in ${stats.measured} answers`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))}ms`;
  const s = ms / 1000;
  if (s < 90) return `${Math.round(s)}s`;
  const m = s / 60;
  if (m < 90) return `${Math.round(m)}m`;
  const h = m / 60;
  if (h < 48) return `${h.toFixed(1)}h`;
  return `${(h / 24).toFixed(1)}d`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const pad = (value: string | number, width: number, left = false): string =>
  left ? String(value).padEnd(width) : String(value).padStart(width);

/** Human-readable report. Contains only categories, counts and opaque fingerprints. */
export function formatReport(report: TrafficReport, top = 20): string {
  const out: string[] = [];
  if (report.from === undefined) {
    out.push('No traffic recorded yet.');
    if (report.malformed) out.push(`${report.malformed} unreadable line(s) skipped.`);
    return out.join('\n');
  }
  const span = formatDuration((report.to ?? report.from) - report.from);
  const upstream = report.categories.filter((c) => !isPolicyCategory(c.category));
  const policies = report.categories.filter((c) => isPolicyCategory(c.category));
  const sum = (list: CategoryStats[], pick: (c: CategoryStats) => number) =>
    list.reduce((total, c) => total + pick(c), 0);
  const answered = sum(upstream, (c) => c.network);
  const failed = sum(upstream, (c) => c.errors);
  const avatarHits = sum(upstream, (c) => c.hits);
  const attempts = sum(upstream, (c) => c.attempts);
  const local = sum(upstream, (c) => c.localFailures);
  out.push(
    `Traffic from ${new Date(report.from).toISOString()} to ${new Date(report.to!).toISOString()} (${span})`,
    `Upstream: ${answered + failed} logical calls reached Azure DevOps (${answered} answered, ${failed} failed) using ${attempts} HTTP attempts incl. retries; ${formatBytes(sum(upstream, (c) => c.bytes))} received where the size was known.`,
    ...(local
      ? [
          `${local} call(s) failed on this PC before anything was sent (e.g. signed out of az); not counted above.`,
        ]
      : []),
    `Avatar cache: ${avatarHits} picture requests served without calling Azure DevOps.`,
    `Policy caches: ${sum(policies, (c) => c.hits)} reuses of cached results (not a count of saved calls; see below).`,
  );
  if (report.malformed) out.push(`${report.malformed} unreadable line(s) skipped.`);

  out.push('', 'Upstream by category');
  const cw = Math.max(8, ...report.categories.map((c) => c.category.length));
  out.push(
    `${pad('category', cw, true)}  ${pad('calls', 6)} ${pad('tries', 6)} ${pad('err', 4)} ${pad('bytes', 9)} ${pad('reqs', 5)} ${pad('stable', 6)} ${pad('changing', 8)} ${pad('hits', 5)}`,
  );
  for (const c of upstream) {
    out.push(
      `${pad(c.category, cw, true)}  ${pad(c.network + c.errors, 6)} ${pad(c.attempts, 6)} ${pad(c.errors, 4)} ${pad(formatBytes(c.bytes), 9)} ${pad(c.requests, 5)} ${pad(c.stable, 6)} ${pad(c.changing, 8)} ${pad(c.hits, 5)}`,
    );
  }
  out.push('("calls" are logical calls; "tries" are HTTP requests sent, retries included.)');
  out.push('("hits" are avatar cache hits for the same request; other categories have none.)');

  out.push('', 'Server cache policies');
  if (policies.length === 0) out.push('No cached result has been reused yet.');
  for (const c of policies) out.push(`${pad(c.category, cw, true)}  ${pad(c.hits, 6)} reuses`);
  out.push(
    'A reuse returns a stored service result (a list, a profile, a tree). It may stand in for no, one or',
    'several Azure DevOps calls, so it is not matched to the upstream rows above.',
  );

  const repeated = report.requests
    .filter((r) => !isPolicyCategory(r.category) && r.network + r.errors > 1)
    .slice(0, top);
  out.push('', `Most repeated upstream requests (top ${repeated.length})`);
  if (repeated.length === 0) out.push('No request has reached Azure DevOps more than once yet.');
  for (const r of repeated) {
    out.push(
      `${r.request}  ${pad(r.category, cw, true)}  calls ${pad(r.network + r.errors, 4)}  err ${pad(r.errors, 3)}  seen over ${pad(formatDuration(r.lastSeen - r.firstSeen), 6)}  ${verdict(r)}`,
    );
  }
  out.push(
    '',
    '"stable" needs at least two identical measured answers; a request seen once is not evidence it never changes.',
  );
  return out.join('\n');
}
