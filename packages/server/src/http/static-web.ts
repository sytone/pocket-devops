import { existsSync } from 'node:fs';
import { join } from 'node:path';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';
import type { ApiErrorBody } from '@pocket/shared';
import { isApiRequest } from './request-path';

const notFoundBody = (message: string): ApiErrorBody => ({
  error: { status: 404, code: 'NOT_FOUND', message },
});

/** Serves the built web app and falls back to index.html for client-side routes. */
export async function registerStaticWeb(app: FastifyInstance, webDir: string): Promise<void> {
  const hasBuild = existsSync(join(webDir, 'index.html'));

  if (hasBuild) {
    await app.register(fastifyStatic, {
      root: webDir,
      // Without this the plugin's own "public, max-age=0" replaces the policy set below.
      cacheControl: false,
      setHeaders(reply, filePath) {
        const hashed = /[\\/]assets[\\/]/.test(filePath);
        reply.header('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  } else {
    app.log.warn(`Web build not found in ${webDir}. Run "npm run build" (or use "npm run dev").`);
  }

  app.setNotFoundHandler(async (request, reply) => {
    const isApi = isApiRequest(request);
    const wantsPage =
      request.method === 'GET' && !isApi && (request.headers.accept ?? '').includes('text/html');

    if (wantsPage && hasBuild)
      return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
    if (wantsPage) {
      return reply
        .code(503)
        .type('text/plain')
        .send('Pocket DevOps: the web app has not been built yet. Run "npm run build".');
    }
    return reply.code(404).send(notFoundBody(isApi ? 'Unknown API route.' : 'Not found.'));
  });
}
