import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLogChunk } from '../api';
import {
  LOG_CHUNK,
  dropEarliest,
  earlierRange,
  initialScroll,
  laterRange,
  mergeChunk,
  tailStart,
  toWindow,
  lastLine,
  LIVE_WINDOW_MAX,
  type InitialScroll,
  type LogPlan,
  type LogWindow,
} from '../model/logWindow';
import { useVisibleInterval } from './useVisibleInterval';
import { useScrollAnchor } from './useLogScroll';

export const LIVE_POLL_MS = 3_000;
// A burst of output can be many chunks; this bounds a single catch-up so one poll never runs away.
const MAX_CATCH_UP_CHUNKS = 6;

type Phase = 'loading' | 'ready' | 'error';

interface LogState {
  phase: Phase;
  error?: unknown;
  window?: LogWindow;
  /** Where to scroll once, right after the first lines appear. */
  initial?: InitialScroll;
}

export interface LogChunks {
  phase: Phase;
  error: unknown;
  window: LogWindow | undefined;
  initial: InitialScroll | undefined;
  busy: 'earlier' | 'later' | undefined;
  /** Lines still unloaded before the window. */
  loadEarlier: () => Promise<void>;
  loadLater: () => Promise<void>;
  retry: () => void;
}

interface Options {
  runId: number;
  logId: number;
  /** How to open the log. Read once, when the log is first loaded. */
  plan: LogPlan;
  /** The step is writing now: keep appending new lines. */
  live: boolean;
  /** A manual "load earlier/later" failed (live polling failures are silent). */
  onError?: (error: unknown) => void;
}

/**
 * Loads one step's log in slices and keeps a contiguous window of it. Opening position, "earlier"/"later" paging and
 * live tailing are all expressed as ranges against the same window (see model/logWindow). Lines added above the
 * reader keep what they are looking at in place.
 * Mount it with a `key` per log: it loads once and holds no state across logs.
 */
export function useLogChunks({ runId, logId, plan, live, onError }: Options): LogChunks {
  const [state, setState] = useState<LogState>({ phase: 'loading' });
  const [busy, setBusy] = useState<'earlier' | 'later' | undefined>();
  const [attempt, setAttempt] = useState(0);
  const keepPlace = useScrollAnchor(state.window);

  const windowRef = useRef<LogWindow | undefined>(undefined);
  const inFlight = useRef(false);
  const planRef = useRef(plan);
  const errorHandler = useRef(onError);
  useEffect(() => {
    errorHandler.current = onError;
  });

  const commit = useCallback((next: LogWindow) => {
    windowRef.current = next;
    setState((s) => ({ ...s, phase: 'ready', error: undefined, window: next }));
  }, []);

  // First load: the top, or the end of the log when the step is running or failed.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    windowRef.current = undefined;

    (async () => {
      const head = await fetchLogChunk(runId, logId, { start: 1, limit: LOG_CHUNK }, signal);
      let next = toWindow(head);
      const wantsTail = planRef.current.start === 'tail' && head.totalLines > lastLine(next);
      if (wantsTail) {
        const tail = await fetchLogChunk(
          runId,
          logId,
          { start: tailStart(head.totalLines), limit: LOG_CHUNK },
          signal,
        );
        next = toWindow(tail);
      }
      windowRef.current = next;
      setState({ phase: 'ready', window: next, initial: initialScroll(planRef.current, next) });
    })().catch((error: unknown) => {
      if (!signal.aborted) setState({ phase: 'error', error });
    });

    return () => controller.abort();
  }, [runId, logId, attempt]);

  const loadEarlier = useCallback(async () => {
    const current = windowRef.current;
    const range = current && earlierRange(current);
    if (!range || inFlight.current) return;
    inFlight.current = true;
    setBusy('earlier');
    try {
      const chunk = await fetchLogChunk(runId, logId, range);
      keepPlace();
      commit(mergeChunk(windowRef.current, chunk));
    } catch (error) {
      errorHandler.current?.(error);
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }, [commit, keepPlace, logId, runId]);

  const loadLater = useCallback(async () => {
    const current = windowRef.current;
    if (!current || inFlight.current) return;
    inFlight.current = true;
    setBusy('later');
    try {
      commit(mergeChunk(windowRef.current, await fetchLogChunk(runId, logId, laterRange(current))));
    } catch (error) {
      errorHandler.current?.(error);
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }, [commit, logId, runId]);

  /** Appends whatever was written since the last look, a few chunks at a time. Failures are retried on the next tick. */
  const catchUp = useCallback(async () => {
    if (!windowRef.current || inFlight.current) return;
    inFlight.current = true;
    try {
      for (let i = 0; i < MAX_CATCH_UP_CHUNKS && windowRef.current; i++) {
        const chunk = await fetchLogChunk(runId, logId, laterRange(windowRef.current));
        commit(dropEarliest(mergeChunk(windowRef.current, chunk), LIVE_WINDOW_MAX));
        if (!chunk.hasMore) break;
      }
    } catch {
      // Live updates are best effort: the next tick tries again.
    } finally {
      inFlight.current = false;
    }
  }, [commit, logId, runId]);

  useVisibleInterval(() => void catchUp(), LIVE_POLL_MS, live && state.phase === 'ready');

  // The step just finished: one last look so the end of the log is not left behind.
  const wasLive = useRef(live);
  useEffect(() => {
    if (wasLive.current && !live) void catchUp();
    wasLive.current = live;
  }, [live, catchUp]);

  const retry = useCallback(() => {
    setState({ phase: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return {
    phase: state.phase,
    error: state.error,
    window: state.window,
    initial: state.initial,
    busy,
    loadEarlier,
    loadLater,
    retry,
  };
}
