import { toSearch } from '@/api/client';

/** Builders for the in-app URL map documented in GUIDE.md, so no screen hand-assembles a path. */
export const routes = {
  home: '/',
  settings: '/settings',
  search: (params?: { q?: string; scope?: string }) => `/search${toSearch(params)}`,

  workItems: (params?: { view?: string }) => `/work${toSearch(params)}`,
  workItem: (id: number, params?: { tab?: string }) => `/work/${id}${toSearch(params)}`,
  newWorkItem: (params?: { type?: string; parent?: number }) => `/work/new${toSearch(params)}`,

  code: (params?: { tab?: 'prs' | 'repos' }) => `/code${toSearch(params)}`,
  pullRequest: (id: number, params?: { tab?: string }) => `/code/pr/${id}${toSearch(params)}`,
  repo: (name: string, params?: { tab?: string; ref?: string; path?: string }) =>
    `/code/repos/${encodeURIComponent(name)}${toSearch(params)}`,
  file: (repo: string, params: { path: string; ref?: string; line?: number }) =>
    `/code/repos/${encodeURIComponent(repo)}/file${toSearch(params)}`,
  commit: (repo: string, commitId: string) =>
    `/code/repos/${encodeURIComponent(repo)}/commit/${commitId}`,

  pipelines: (params?: { tab?: 'runs' | 'pipelines' }) => `/pipelines${toSearch(params)}`,
  pipeline: (id: number) => `/pipelines/def/${id}`,
  run: (id: number, params?: { tab?: string }) => `/pipelines/run/${id}${toSearch(params)}`,
} as const;
