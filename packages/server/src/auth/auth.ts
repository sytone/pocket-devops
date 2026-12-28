import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { API_HEADERS, loginSchema, type SessionInfo } from '@pocket/shared';
import { AccessDeniedError, AppError } from '../core/errors';
import { parseInput } from '../core/validation';
import { effectivePath, isApiRequest } from '../http/request-path';
import { normalizeCode, type AccessSecrets } from './access-secrets';
import { SESSION_COOKIE, safeEqual, type SessionTokens } from './session-tokens';

const PUBLIC_API_PATHS = new Set(['/api/session', '/api/auth/login']);
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface AuthDeps {
  secrets: AccessSecrets;
  sessions: SessionTokens;
  organization: string;
}

/** Gate for the whole API: a valid session cookie, plus a CSRF marker on mutations. */
export function registerAccessGate(app: FastifyInstance, { sessions }: AuthDeps): void {
  app.addHook('onRequest', async (request) => {
    if (!isApiRequest(request) || PUBLIC_API_PATHS.has(effectivePath(request))) return;

    if (!sessions.verify(request.cookies[SESSION_COOKIE])) throw new AccessDeniedError();

    if (!SAFE_METHODS.has(request.method) && !request.headers[API_HEADERS.csrf]) {
      throw new AppError(403, 'CSRF_BLOCKED', 'Missing request marker.');
    }
  });
}

function startSession(request: FastifyRequest, reply: FastifyReply, sessions: SessionTokens): void {
  reply.setCookie(SESSION_COOKIE, sessions.issue(), {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    maxAge: sessions.maxAgeSeconds,
    secure: request.protocol === 'https',
  });
}

const RATE_LIMIT = { rateLimit: { max: 8, timeWindow: '1 minute' } };

export function registerAuthRoutes(
  app: FastifyInstance,
  { secrets, sessions, organization }: AuthDeps,
): void {
  const codeMatches = (candidate: string): boolean =>
    safeEqual(normalizeCode(candidate), secrets.accessCode);

  app.get('/api/session', async (request): Promise<SessionInfo> => ({
    authenticated: sessions.verify(request.cookies[SESSION_COOKIE]),
    organization,
  }));

  app.post('/api/auth/login', { config: RATE_LIMIT }, async (request, reply) => {
    const { code } = parseInput(loginSchema, request.body);
    if (!codeMatches(code)) throw new AppError(401, 'BAD_CODE', 'That access code is not correct.');
    startSession(request, reply, sessions);
    return { authenticated: true };
  });

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { authenticated: false };
  });

  // Magic link printed as a QR code at startup: /login?code=XXXX-XXXX-XXXX
  app.get<{ Querystring: { code?: string } }>(
    '/login',
    { config: RATE_LIMIT },
    async (request, reply) => {
      const code = request.query.code;
      if (code && codeMatches(code)) {
        startSession(request, reply, sessions);
        return reply.redirect('/', 303);
      }
      return reply.redirect('/?login=failed', 303);
    },
  );
}
