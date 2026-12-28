import { looksLikeFolder, normalizePath, parentPath, ROOT } from './paths';
import { DEFAULT_TAB, parseTab, type RepoTab } from './urls';
import { formatRef, normalizeSelection, parseRef, type RefSelection } from './version';

/** Everything the repository browser keeps in the URL. */
export interface RepoView {
  tab: RepoTab;
  /** `undefined` means the default branch. */
  ref: RefSelection | undefined;
  /** Folder shown on Files; history filter on Commits. */
  path: string;
}

export function parseRepoView(params: URLSearchParams): RepoView {
  return {
    tab: parseTab(params.get('tab')),
    ref: parseRef(params.get('ref')),
    path: normalizePath(params.get('path')),
  };
}

/** Writes a view back to query parameters, leaving defaults out so URLs stay short. */
export function serializeRepoView(view: RepoView, defaultBranch?: string): URLSearchParams {
  const params = new URLSearchParams();
  if (view.tab !== DEFAULT_TAB) params.set('tab', view.tab);
  const ref = formatRef(normalizeSelection(view.ref, defaultBranch));
  if (ref) params.set('ref', ref);
  if (view.path !== ROOT) params.set('path', view.path);
  return params;
}

/**
 * Switching to Files from the commit history of a file should land in that file's folder, not "inside" the file.
 * The path is a guess from its name, which is right for nearly every repository.
 */
export function viewForTab(view: RepoView, tab: RepoTab): RepoView {
  if (tab === view.tab) return view;
  const path =
    tab === 'files' && view.tab === 'commits' && !looksLikeFolder(view.path, view.path)
      ? parentPath(view.path)
      : view.path;
  return { ...view, tab, path };
}
