import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  logQuerySchema,
  pipelineListQuerySchema,
  queueRunSchema,
  retryStageSchema,
  runListQuerySchema,
} from '@pocket/shared';
import { parseInput } from '../../core/validation';
import { pipeUpstream } from '../../http/stream';
import type { PipelineService } from './pipeline.service';

const idParams = z.object({ id: z.coerce.number().int().positive() });
const logParams = idParams.extend({ logId: z.coerce.number().int().positive() });
const artifactParams = idParams.extend({ name: z.string().min(1).max(500) });
const stageParams = idParams.extend({ stage: z.string().min(1).max(200) });
const branchQuery = z.object({ q: z.string().trim().max(200).optional() });

export function registerPipelineRoutes(app: FastifyInstance, pipelines: PipelineService): void {
  app.get('/api/pipelines', (request) => {
    const { q } = parseInput(pipelineListQuerySchema, request.query);
    return pipelines.listPipelines(request.project, q);
  });

  app.get('/api/pipelines/:id/branches', (request) => {
    const { id } = parseInput(idParams, request.params);
    const { q } = parseInput(branchQuery, request.query);
    return pipelines.getBranches(request.project, id, q);
  });

  app.get('/api/runs', (request) =>
    pipelines.listRuns(request.project, parseInput(runListQuerySchema, request.query)),
  );

  app.get('/api/runs/:id', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pipelines.getRun(request.project, id);
  });

  app.get('/api/runs/:id/timeline', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pipelines.getTimeline(request.project, id);
  });

  app.get('/api/runs/:id/logs/:logId', (request) => {
    const { id, logId } = parseInput(logParams, request.params);
    const { start, end, limit } = parseInput(logQuerySchema, request.query);
    return pipelines.getLog(request.project, id, logId, { start, end, limit });
  });

  app.get('/api/runs/:id/artifacts', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pipelines.getArtifacts(request.project, id);
  });

  app.get('/api/runs/:id/artifacts/:name/download', async (request, reply) => {
    const { id, name } = parseInput(artifactParams, request.params);
    const upstream = await pipelines.openArtifact(request.project, id, name);
    return pipeUpstream(reply, upstream, {
      contentType: 'application/zip',
      downloadAs: `${name}.zip`,
      cacheControl: 'private, no-store',
    });
  });

  app.get('/api/runs/:id/changes', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pipelines.getChanges(request.project, id);
  });

  app.get('/api/runs/:id/workitems', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pipelines.getWorkItems(request.project, id);
  });

  app.get('/api/runs/:id/tests', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pipelines.getTests(request.project, id);
  });

  app.post('/api/runs', (request, reply) => {
    reply.code(201);
    return pipelines.queue(request.project, parseInput(queueRunSchema, request.body));
  });

  app.post('/api/runs/:id/cancel', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pipelines.cancel(request.project, id);
  });

  app.post('/api/runs/:id/stages/:stage/retry', (request) => {
    const { id, stage } = parseInput(stageParams, request.params);
    const { forceRetryAllJobs } = parseInput(retryStageSchema, request.body ?? {});
    return pipelines.retryStage(request.project, id, stage, forceRetryAllJobs);
  });
}
