import { useMemo, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/api/query-client';
import { useProject } from './ProjectProvider';

/**
 * A fresh query cache per project, so data from one project can never be shown in another
 * and individual query keys do not have to carry the project name.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const { project } = useProject();
  const client = useMemo(() => createQueryClient(), [project]); // eslint-disable-line react-hooks/exhaustive-deps
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
