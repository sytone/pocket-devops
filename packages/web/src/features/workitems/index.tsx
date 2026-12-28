import type { RouteObject } from 'react-router';

export { WorkItemRow } from './components/WorkItemRow';
export { WorkItemTypeIcon } from './components/WorkItemTypeIcon';
export { useWorkItemList } from './api';

export const workItemRoutes: RouteObject[] = [
  {
    path: '/work',
    lazy: async () => ({ Component: (await import('./pages/WorkListPage')).default }),
  },
  // Listed before ':id' so "new" is never read as a work item number.
  {
    path: '/work/new',
    lazy: async () => ({ Component: (await import('./pages/NewWorkItemPage')).default }),
  },
  {
    path: '/work/:id',
    lazy: async () => ({ Component: (await import('./pages/WorkItemPage')).default }),
  },
];
