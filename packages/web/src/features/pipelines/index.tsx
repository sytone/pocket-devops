import type { RouteObject } from 'react-router';

/** Each screen is its own chunk, loaded when first visited. */
export const pipelineRoutes: RouteObject[] = [
  {
    path: '/pipelines',
    lazy: async () => ({ Component: (await import('./pages/PipelinesPage')).default }),
  },
  {
    path: '/pipelines/def/:id',
    lazy: async () => ({ Component: (await import('./pages/PipelineDetailPage')).default }),
  },
  {
    path: '/pipelines/run/:id',
    lazy: async () => ({ Component: (await import('./pages/RunDetailPage')).default }),
  },
  {
    path: '/pipelines/run/:id/log/:logId',
    lazy: async () => ({ Component: (await import('./pages/LogPage')).default }),
  },
];

// What other features may use: a run row, the run list hook, and the status vocabulary.
export { RunRow } from './components/RunRow';
export { RunStatusBadge } from './components/RunStatusBadge';
export { useRunList } from './api';
export { statusPresentation } from './model/status';
