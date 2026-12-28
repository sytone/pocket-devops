import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

interface DiffRouteState {
  /** The current history entry was created by opening a diff, so closing can simply go back. */
  diffPushed?: boolean;
}

export interface OpenDiffOptions {
  file: string;
  /** Thread to scroll to once the diff has loaded. */
  thread?: number;
}

const toNumber = (value: string | null): number | undefined => {
  const parsed = value === null ? Number.NaN : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

/**
 * The open file lives in the URL (`?tab=files&file=/src/a.ts&iteration=2&thread=5`), so a diff survives
 * reload and the system back gesture closes it. Opening pushes a history entry; moving between files replaces it.
 */
export function useDiffRoute() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const path = params.get('file') ?? undefined;
  const iteration = toNumber(params.get('iteration'));
  const thread = toNumber(params.get('thread'));
  const pushed = (location.state as DiffRouteState | null)?.diffPushed === true;

  const open = useCallback(
    ({ file, thread: threadId }: OpenDiffOptions) => {
      const next = new URLSearchParams(location.search);
      next.set('tab', 'files');
      next.set('file', file);
      if (threadId === undefined) next.delete('thread');
      else next.set('thread', String(threadId));
      const state: DiffRouteState = { diffPushed: true };
      navigate({ search: next.toString() }, { state });
    },
    [location.search, navigate],
  );

  /** Switch to another file (previous/next) without growing the history. */
  const move = useCallback(
    (file: string) => {
      const next = new URLSearchParams(location.search);
      next.set('file', file);
      next.delete('thread');
      navigate({ search: next.toString() }, { replace: true, state: location.state });
    },
    [location.search, location.state, navigate],
  );

  const close = useCallback(() => {
    if (pushed) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(location.search);
    next.delete('file');
    next.delete('thread');
    navigate({ search: next.toString() }, { replace: true });
  }, [pushed, location.search, navigate]);

  /** Look at the pull request as of an earlier push; undefined returns to all changes. */
  const setIteration = useCallback(
    (next: number | undefined) => {
      const params = new URLSearchParams(location.search);
      if (next === undefined) params.delete('iteration');
      else params.set('iteration', String(next));
      navigate({ search: params.toString() }, { replace: true, state: location.state });
    },
    [location.search, location.state, navigate],
  );

  return { path, iteration, thread, open, move, close, setIteration };
}

export type DiffRoute = ReturnType<typeof useDiffRoute>;
