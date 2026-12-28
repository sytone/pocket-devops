import type { FastifyInstance } from 'fastify';
import { directoryReportsSchema, type DirectorySettings } from '@pocket/shared';
import { parseInput } from '../../core/validation';
import type { DirectoryService } from './directory.service';

export interface DirectoryRouteDeps {
  directory: DirectoryService;
  /** DIRECTORY_ROOT: what Settings starts with. */
  defaultRoot: string;
}

/**
 * Org chart for "Assign to". Behind the access gate like every API route. Reports are requested with
 * POST so a manager's address never appears in URLs or access logs.
 */
export function registerDirectoryRoutes(
  app: FastifyInstance,
  { directory, defaultRoot }: DirectoryRouteDeps,
): void {
  app.get('/api/directory', (): DirectorySettings => ({ defaultRoot }));

  app.post('/api/directory/reports', (request) => {
    const { root, refresh } = parseInput(directoryReportsSchema, request.body ?? {});
    return directory.reports(root, { refresh });
  });
}
