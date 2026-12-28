import type { RouteObject } from 'react-router';
import { homeRoutes } from '@/features/home';
import { workItemRoutes } from '@/features/workitems';
import { pullRequestRoutes } from '@/features/pullrequests';
import { repoRoutes } from '@/features/repos';
import { pipelineRoutes } from '@/features/pipelines';
import { searchRoutes } from '@/features/search';
import { settingsRoutes } from '@/features/settings';
import { AppShell } from './AppShell';
import { NotFound, RouteError } from './RouteError';

/** Every screen of the app. Each feature owns its own routes; this file only assembles them. */
export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      ...homeRoutes,
      ...workItemRoutes,
      ...pullRequestRoutes,
      ...repoRoutes,
      ...pipelineRoutes,
      ...searchRoutes,
      ...settingsRoutes,
      { path: '*', element: <NotFound /> },
    ],
  },
];
