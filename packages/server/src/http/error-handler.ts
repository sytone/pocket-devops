import type { FastifyError, FastifyInstance } from 'fastify';
import type { ApiErrorBody } from '@pocket/shared';
import { AppError } from '../core/errors';

const body = (status: number, code: string, message: string, hint?: string): ApiErrorBody => ({
  error: { status, code, message, ...(hint ? { hint } : {}) },
});

/** Turns every failure into the ApiErrorBody envelope and keeps stack traces server-side. */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (error instanceof AppError) {
      if (error.status >= 500 && error.code !== 'ADO_AUTH')
        request.log.error({ err: error }, error.message);
      return reply
        .status(error.status)
        .send(body(error.status, error.code, error.message, error.hint));
    }

    const status =
      'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : 500;
    if (status === 429) {
      return reply
        .status(429)
        .send(body(429, 'RATE_LIMITED', 'Too many attempts. Wait a minute and try again.'));
    }
    if (status >= 400 && status < 500) {
      return reply.status(status).send(body(status, 'BAD_REQUEST', error.message));
    }

    request.log.error({ err: error }, 'Unhandled error');
    return reply
      .status(500)
      .send(body(500, 'INTERNAL_ERROR', 'Something went wrong on the server.'));
  });
}
