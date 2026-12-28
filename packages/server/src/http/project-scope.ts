import type { FastifyInstance } from 'fastify';
import { API_HEADERS } from '@pocket/shared';
import { ValidationError } from '../core/errors';

declare module 'fastify' {
  interface FastifyRequest {
    /** Azure DevOps project this request targets. */
    project: string;
  }
}

// The name is always URL-encoded before use, so only reject empty, oversized or control characters.
// eslint-disable-next-line no-control-regex
const VALID_PROJECT = /^[^\u0000-\u001f\u007f]{1,64}$/u;

/**
 * Resolves the target project: the x-ado-project header, else a `?project=` query parameter, else the default.
 * The query form exists for URLs a browser loads on its own (images, downloads), which cannot carry headers.
 */
export function registerProjectScope(app: FastifyInstance, defaultProject: string): void {
  app.decorateRequest('project', '');
  app.addHook('onRequest', async (request) => {
    const project =
      requestedProject(request.headers[API_HEADERS.project], request.url) || defaultProject;
    if (!VALID_PROJECT.test(project)) throw new ValidationError('Invalid project name.');
    request.project = project;
  });
}

function requestedProject(header: string | string[] | undefined, url: string): string | undefined {
  const fromHeader = (Array.isArray(header) ? header[0] : header)?.trim();
  if (fromHeader) return fromHeader;
  return new URL(url, 'http://local').searchParams.get('project')?.trim() || undefined;
}
