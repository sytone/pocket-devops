import type { LogChunk } from '@pocket/shared';
import { parseLogLines } from '@/lib/logs';
import { isActiveStatus, type NodeStatus } from './status';

/** Lines requested per call. Small enough for a phone to render instantly, large enough to rarely need more. */
export const LOG_CHUNK = 500;
/** While following a live log, older lines are dropped beyond this to keep the page light. */
export const LIVE_WINDOW_MAX = 4000;

/** A contiguous slice of a log, numbered from `first` (1-based) within a log of `total` lines. */
export interface LogWindow {
  first: number;
  lines: string[];
  total: number;
}

export type LogStart = 'top' | 'tail';

export interface LogPlan {
  start: LogStart;
  /** Scroll to the first error once loaded. */
  focusError: boolean;
  /** The step is still writing: keep appending. */
  live: boolean;
}

/** Where to open a log: the culprit for a failed step, the tail of a live one, otherwise the top. */
export function planForStatus(status: NodeStatus | undefined): LogPlan {
  if (status === 'failed') return { start: 'tail', focusError: true, live: false };
  if (isActiveStatus(status))
    return { start: 'tail', focusError: false, live: status === 'running' };
  return { start: 'top', focusError: false, live: false };
}

export const lastLine = (w: LogWindow): number => w.first + w.lines.length - 1;
export const hasEarlier = (w: LogWindow): boolean => w.first > 1;
export const hasLater = (w: LogWindow): boolean => lastLine(w) < w.total;

export const tailStart = (total: number, size = LOG_CHUNK): number => Math.max(1, total - size + 1);

export const toWindow = (chunk: LogChunk): LogWindow => ({
  first: chunk.startLine,
  lines: chunk.lines,
  total: chunk.totalLines,
});

/** Request for the lines just before the window. */
export function earlierRange(
  w: LogWindow,
  size = LOG_CHUNK,
): { start: number; end: number; limit: number } | undefined {
  if (!hasEarlier(w)) return undefined;
  return { start: Math.max(1, w.first - size), end: w.first - 1, limit: size };
}

/** Request for the lines just after the window. */
export function laterRange(w: LogWindow, size = LOG_CHUNK): { start: number; limit: number } {
  return { start: lastLine(w) + 1, limit: size };
}

/**
 * Folds a fetched chunk into the window. Overlapping lines take the fresh copy, touching ranges are joined,
 * and a chunk that cannot connect (a jump) replaces the window.
 */
export function mergeChunk(window: LogWindow | undefined, chunk: LogChunk): LogWindow {
  const incoming = toWindow(chunk);
  if (!window) return incoming;
  if (chunk.lines.length === 0)
    return { ...window, total: Math.max(window.total, chunk.totalLines) };

  const end = lastLine(window);
  const chunkEnd = lastLine(incoming);
  if (chunk.startLine > end + 1 || chunkEnd < window.first - 1) return incoming;

  const first = Math.min(window.first, chunk.startLine);
  const last = Math.max(end, chunkEnd);
  const lines: string[] = [];
  for (let n = first; n <= last; n++) {
    const fresh = n >= chunk.startLine && n <= chunkEnd;
    lines.push((fresh ? chunk.lines[n - chunk.startLine] : window.lines[n - window.first]) ?? '');
  }
  return { first, lines, total: Math.max(window.total, chunk.totalLines) };
}

/** Drops the oldest lines past `max`, for logs that keep growing while open. */
export function dropEarliest(window: LogWindow, max = LIVE_WINDOW_MAX): LogWindow {
  const excess = window.lines.length - max;
  return excess > 0
    ? { ...window, first: window.first + excess, lines: window.lines.slice(excess) }
    : window;
}

// Some tools print "ERROR: ..." or "fatal: ..." without the ##[error] marker.
const PLAIN_ERROR = /^\s*(?:error|fatal|failed)\b\s*[:!\]-]/i;

/** Line number of the first error in the window, or undefined when there is none. */
export function firstErrorLine(window: LogWindow): number | undefined {
  const parsed = parseLogLines(window.lines, window.first);
  return (parsed.find((l) => l.kind === 'error') ?? parsed.find((l) => PLAIN_ERROR.test(l.text)))
    ?.number;
}

/** What to do after the first chunk(s) arrive: where to scroll. */
export type InitialScroll = { kind: 'line'; line: number } | { kind: 'end' } | { kind: 'top' };

export function initialScroll(plan: LogPlan, window: LogWindow): InitialScroll {
  if (plan.focusError) {
    const line = firstErrorLine(window);
    return line === undefined ? { kind: 'end' } : { kind: 'line', line };
  }
  return plan.start === 'tail' ? { kind: 'end' } : { kind: 'top' };
}
