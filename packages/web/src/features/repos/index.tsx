import type { RouteObject } from 'react-router';

export { RepoList } from './components/RepoList';
export { RepoRow } from './components/RepoRow';
export { FileTypeIcon } from './components/FileTypeIcon';
export { ChangeTypeIcon } from './components/ChangeTypeIcon';
export { RefChip } from './components/RefChip';

export const repoRoutes: RouteObject[] = [
  {
    path: '/code/repos/:repo',
    lazy: async () => ({ Component: (await import('./pages/RepoPage')).default }),
  },
  {
    path: '/code/repos/:repo/file',
    lazy: async () => ({ Component: (await import('./pages/FilePage')).default }),
  },
  {
    path: '/code/repos/:repo/commit/:commitId',
    lazy: async () => ({ Component: (await import('./pages/CommitPage')).default }),
  },
  {
    path: '/code/repos/:repo/compare',
    lazy: async () => ({ Component: (await import('./pages/ComparePage')).default }),
  },
];
