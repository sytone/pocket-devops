import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  createThreadSchema,
  diffQuerySchema,
  iterationQuerySchema,
  pullRequestActionSchema,
  pullRequestListQuerySchema,
  replySchema,
  threadStatusSchema,
  updateDescriptionSchema,
  voteSchema,
} from '@pocket/shared';
import { parseInput } from '../../core/validation';
import type { PullRequestService } from './pull-request.service';

const idParams = z.object({ id: z.coerce.number().int().positive() });
const threadParams = idParams.extend({ threadId: z.coerce.number().int().positive() });

export function registerPullRequestRoutes(
  app: FastifyInstance,
  pullRequests: PullRequestService,
): void {
  app.get('/api/pullrequests', (request) =>
    pullRequests.list(request.project, parseInput(pullRequestListQuerySchema, request.query)),
  );

  app.get('/api/pullrequests/:id', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.get(request.project, id);
  });

  app.get('/api/pullrequests/:id/policies', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.getPolicies(request.project, id);
  });

  app.get('/api/pullrequests/:id/threads', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.getThreads(request.project, id);
  });

  app.get('/api/pullrequests/:id/iterations', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.getIterations(request.project, id);
  });

  app.get('/api/pullrequests/:id/commits', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.getCommits(request.project, id);
  });

  app.get('/api/pullrequests/:id/changes', (request) => {
    const { id } = parseInput(idParams, request.params);
    const { iteration } = parseInput(iterationQuerySchema, request.query);
    return pullRequests.getChanges(request.project, id, iteration);
  });

  app.get('/api/pullrequests/:id/diff', (request) => {
    const { id } = parseInput(idParams, request.params);
    const { path, iteration } = parseInput(diffQuerySchema, request.query);
    return pullRequests.getFileDiff(request.project, id, path, iteration);
  });

  app.patch('/api/pullrequests/:id/description', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.updateDescription(
      request.project,
      id,
      parseInput(updateDescriptionSchema, request.body),
    );
  });

  app.post('/api/pullrequests/:id/vote', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.vote(request.project, id, parseInput(voteSchema, request.body));
  });

  app.post('/api/pullrequests/:id/actions', (request) => {
    const { id } = parseInput(idParams, request.params);
    return pullRequests.act(request.project, id, parseInput(pullRequestActionSchema, request.body));
  });

  app.post('/api/pullrequests/:id/threads', (request, reply) => {
    const { id } = parseInput(idParams, request.params);
    reply.code(201);
    return pullRequests.createThread(
      request.project,
      id,
      parseInput(createThreadSchema, request.body),
    );
  });

  app.post('/api/pullrequests/:id/threads/:threadId/comments', (request, reply) => {
    const { id, threadId } = parseInput(threadParams, request.params);
    reply.code(201);
    return pullRequests.reply(request.project, id, threadId, parseInput(replySchema, request.body));
  });

  app.patch('/api/pullrequests/:id/threads/:threadId', (request) => {
    const { id, threadId } = parseInput(threadParams, request.params);
    return pullRequests.setThreadStatus(
      request.project,
      id,
      threadId,
      parseInput(threadStatusSchema, request.body),
    );
  });
}
