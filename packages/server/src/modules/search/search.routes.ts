import type { FastifyInstance } from 'fastify';
import { searchQuerySchema } from '@pocket/shared';
import { parseInput } from '../../core/validation';
import type { SearchService } from './search.service';

export function registerSearchRoutes(app: FastifyInstance, search: SearchService): void {
  app.get('/api/search/code', (request) => {
    const { q, limit, offset, repo } = parseInput(searchQuerySchema, request.query);
    return search.searchCode(request.project, { q, limit, offset, repo });
  });

  app.get('/api/search/workitems', (request) => {
    const { q, limit, offset } = parseInput(searchQuerySchema, request.query);
    return search.searchWorkItems(request.project, { q, limit, offset });
  });
}
