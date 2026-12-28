import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { normalizePath } from '../lib/paths';
import type { RepoTab } from '../lib/urls';
import { parseRepoView, serializeRepoView, viewForTab, type RepoView } from '../lib/view-state';
import type { RefSelection } from '../lib/version';

export interface RepoViewApi {
  view: RepoView;
  /** Tabs replace the history entry: they are modes of one screen, not places to go back to. */
  setTab: (tab: RepoTab) => void;
  /** Changing branch, tag or folder pushes history so Back climbs out of a folder or returns to the last ref. */
  setRef: (ref: RefSelection | undefined) => void;
  setPath: (path: string) => void;
}

/**
 * Tab, ref and path of the repository browser, kept in the URL. Every change is one
 * `setSearchParams` call built from a single parsed view, so parameters can never overwrite each other.
 */
export function useRepoView(defaultBranch: string | undefined): RepoViewApi {
  const [params, setParams] = useSearchParams();
  const view = useMemo(() => parseRepoView(params), [params]);

  const commit = useCallback(
    (next: RepoView, replace: boolean) =>
      setParams(serializeRepoView(next, defaultBranch), { replace }),
    [defaultBranch, setParams],
  );

  return useMemo(
    () => ({
      view,
      setTab: (tab) => commit(viewForTab(view, tab), true),
      setRef: (ref) => commit({ ...view, ref }, false),
      setPath: (path) => commit({ ...view, path: normalizePath(path) }, false),
    }),
    [view, commit],
  );
}
