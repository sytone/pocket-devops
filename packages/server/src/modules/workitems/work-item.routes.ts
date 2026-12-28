import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  addCommentSchema,
  createWorkItemSchema,
  updateWorkItemSchema,
  workItemListQuerySchema,
} from '@pocket/shared';
import { parseInput } from '../../core/validation';
import type { WorkItemMetadataService } from './work-item-metadata.service';
import type { WorkItemPlanningService } from './work-item-planning.service';
import type { WorkItemService } from './work-item.service';

const idParams = z.object({ id: z.coerce.number().int().positive() });
const pagingQuery = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
const queryRunParams = z.object({ id: z.string().min(1).max(200) });
const queryListQuery = z.object({ parent: z.string().min(1).max(500).optional() });
const tagQuery = z.object({
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
const teamParams = z.object({ teamId: z.string().min(1).max(200) });
const iterationParams = teamParams.extend({ iterationId: z.string().min(1).max(200) });
const backlogParams = teamParams.extend({ levelId: z.string().min(1).max(200) });

export interface WorkItemRouteDeps {
  workItems: WorkItemService;
  metadata: WorkItemMetadataService;
  planning: WorkItemPlanningService;
}

export function registerWorkItemRoutes(
  app: FastifyInstance,
  { workItems, metadata, planning }: WorkItemRouteDeps,
): void {
  // --- reference data ---------------------------------------------------------------------
  app.get('/api/workitems/meta/types', (request) => metadata.getTypes(request.project));
  app.get('/api/workitems/meta/areas', (request) =>
    metadata.getClassification(request.project, 'areas'),
  );
  app.get('/api/workitems/meta/iterations', (request) =>
    metadata.getClassification(request.project, 'iterations'),
  );
  app.get('/api/workitems/meta/tags', (request) => {
    const { q, limit } = parseInput(tagQuery, request.query);
    return metadata.searchTags(request.project, q ?? '', limit);
  });

  // --- lists & detail ---------------------------------------------------------------------
  app.get('/api/workitems', (request) =>
    workItems.list(request.project, parseInput(workItemListQuerySchema, request.query)),
  );

  app.get('/api/workitems/:id', (request) => {
    const { id } = parseInput(idParams, request.params);
    return workItems.getDetail(request.project, id);
  });

  app.get('/api/workitems/:id/comments', (request) => {
    const { id } = parseInput(idParams, request.params);
    return workItems.getComments(request.project, id);
  });

  app.get('/api/workitems/:id/history', (request) => {
    const { id } = parseInput(idParams, request.params);
    return workItems.getHistory(request.project, id);
  });

  // --- mutations --------------------------------------------------------------------------
  app.post('/api/workitems', (request, reply) => {
    const input = parseInput(createWorkItemSchema, request.body);
    reply.code(201);
    return workItems.create(request.project, input);
  });

  app.patch('/api/workitems/:id', (request) => {
    const { id } = parseInput(idParams, request.params);
    return workItems.update(request.project, id, parseInput(updateWorkItemSchema, request.body));
  });

  app.post('/api/workitems/:id/comments', (request, reply) => {
    const { id } = parseInput(idParams, request.params);
    const { text } = parseInput(addCommentSchema, request.body);
    reply.code(201);
    return workItems.addComment(request.project, id, text);
  });

  // --- saved queries ----------------------------------------------------------------------
  app.get('/api/queries', (request) => {
    const { parent } = parseInput(queryListQuery, request.query);
    return planning.listQueries(request.project, parent);
  });

  app.get('/api/queries/:id/run', (request) => {
    const { id } = parseInput(queryRunParams, request.params);
    const { offset, limit } = parseInput(pagingQuery, request.query);
    return planning.runQuery(request.project, id, offset, limit);
  });

  // --- sprints & backlogs -----------------------------------------------------------------
  app.get('/api/teams/:teamId/iterations', (request) => {
    const { teamId } = parseInput(teamParams, request.params);
    return planning.listIterations(request.project, teamId);
  });

  app.get('/api/teams/:teamId/iterations/:iterationId/items', (request) => {
    const { teamId, iterationId } = parseInput(iterationParams, request.params);
    return planning.getIterationItems(request.project, teamId, iterationId);
  });

  app.get('/api/teams/:teamId/backlogs', (request) => {
    const { teamId } = parseInput(teamParams, request.params);
    return planning.listBacklogLevels(request.project, teamId);
  });

  app.get('/api/teams/:teamId/backlogs/:levelId/items', (request) => {
    const { teamId, levelId } = parseInput(backlogParams, request.params);
    return planning.getBacklogItems(request.project, teamId, levelId);
  });
}
