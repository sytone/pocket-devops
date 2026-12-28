import fastifyCompress from '@fastify/compress';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { registerAccessGate, registerAuthRoutes } from './auth/auth';
import type { AccessSecrets } from './auth/access-secrets';
import { SessionTokens } from './auth/session-tokens';
import type { Container } from './container';
import { registerErrorHandling } from './http/error-handler';
import { registerMediaRoutes } from './http/media-routes';
import { registerProjectScope } from './http/project-scope';
import { registerSecurityHeaders } from './http/security-headers';
import { registerStaticWeb } from './http/static-web';
import { registerDirectoryRoutes } from './modules/directory/directory.routes';
import { registerGitRoutes } from './modules/git/git.routes';
import { registerMetaRoutes } from './modules/meta/meta.routes';
import { registerPipelineRoutes } from './modules/pipelines/pipeline.routes';
import { registerPullRequestRoutes } from './modules/pullrequests/pull-request.routes';
import { registerSearchRoutes } from './modules/search/search.routes';
import { registerWorkItemRoutes } from './modules/workitems/work-item.routes';

// Never write the magic-link access code to logs.
const redactUrl = (url: string): string => url.replace(/([?&]code=)[^&]*/i, '$1[REDACTED]');

export async function buildApp(
  container: Container,
  secrets: AccessSecrets,
): Promise<FastifyInstance> {
  const { config } = container;
  const app = Fastify({
    trustProxy: config.trustProxy,
    logger: {
      level: config.logLevel,
      redact: ['req.headers.cookie', 'req.headers.authorization'],
      serializers: {
        req: (req) => ({ method: req.method, url: redactUrl(req.url), remoteAddress: req.ip }),
      },
    },
  });

  await app.register(fastifyCookie);
  await app.register(fastifyCompress, { threshold: 1024 });
  await app.register(fastifyRateLimit, { global: false });

  registerSecurityHeaders(app);
  registerErrorHandling(app);

  const auth = {
    secrets,
    sessions: new SessionTokens(secrets.sessionKey),
    organization: config.organization,
  };
  registerAccessGate(app, auth);
  registerProjectScope(app, config.defaultProject);
  registerAuthRoutes(app, auth);

  registerMediaRoutes(app, {
    http: container.http,
    endpoints: container.endpoints,
    avatars: container.avatars,
    scope: container.tokens,
    traffic: container.traffic,
  });
  // "Refresh saved details" in Settings: forget every cached profile, list and picture now.
  app.post('/api/cache/refresh', async (_request, reply) => {
    container.caches.clearAll();
    container.avatars.clear();
    return reply.code(204).send();
  });
  app.addHook('onClose', async () => container.traffic.close());
  registerMetaRoutes(app, {
    meta: container.meta,
    organization: config.organization,
    defaultProject: config.defaultProject,
    version: config.version,
    mentionAliases: config.mentionAliases,
  });
  registerWorkItemRoutes(app, {
    workItems: container.workItems,
    metadata: container.workItemMetadata,
    planning: container.workItemPlanning,
  });
  registerGitRoutes(app, container.git);
  registerPullRequestRoutes(app, container.pullRequests);
  registerPipelineRoutes(app, container.pipelines);
  registerSearchRoutes(app, container.search);
  registerDirectoryRoutes(app, {
    directory: container.directory,
    defaultRoot: config.directoryRoot,
  });

  await registerStaticWeb(app, config.webDir);
  return app;
}
