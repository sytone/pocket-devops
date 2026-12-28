import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_HEADERS } from '@pocket/shared';
import { loadAccessSecrets } from './auth/access-secrets';
import { buildApp } from './app';
import { loadConfig } from './config/config';
import { createContainer } from './container';
import { AdoApiError } from './core/errors';
import type { AdoHttp, AdoRequest } from './core/http/ado-http';
import type { TokenProvider } from './core/token/token-provider';

const CODE = 'TESTCODE1234';
const GROUPED = 'TEST-CODE-1234';

let root: string;
let app: FastifyInstance;
const seen: AdoRequest[] = [];

const tokens: TokenProvider = {
  getToken: async () => ({
    scheme: 'Bearer',
    value: 'fake',
    expiresOn: Date.now() + 3_600_000,
    user: 'tester@contoso.com',
  }),
  invalidate: () => undefined,
};

/** Stands in for Azure DevOps. A project called "Missing" does not exist. */
const http: AdoHttp = {
  async json<T>(request: AdoRequest): Promise<T> {
    seen.push(request);
    if (request.url.includes('/Missing'))
      throw new AdoApiError(404, 'TF200016: The following project does not exist: Missing');
    if (request.url.endsWith('/_apis/projects')) {
      return { value: [{ id: 'p1', name: 'Fabrikam Web', state: 'wellFormed' }] } as T;
    }
    if (request.url.endsWith('/_apis/git/pullrequests/42')) {
      return {
        pullRequestId: 42,
        repository: { id: 'target' },
        status: request.url.includes('/Closed/') ? 'completed' : 'active',
        description: 'Original  \r\n',
      } as T;
    }
    if (request.method === 'PATCH' && request.url.includes('/pullrequests/42/')) {
      if (request.url.includes('/Restricted/')) throw new AdoApiError(403, 'Permission denied.');
      return request.body as T;
    }
    return { value: [] } as T;
  },
  async jsonWithHeaders<T>(request: AdoRequest) {
    return { data: await this.json<T>(request), headers: new Headers() };
  },
  async text() {
    return '';
  },
  async raw() {
    return new Response('');
  },
};

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'pocket-app-'));
  const webDir = join(root, 'web');
  mkdirSync(join(webDir, 'assets'), { recursive: true });
  writeFileSync(
    join(webDir, 'index.html'),
    '<!doctype html><title>Pocket</title><div id="root"></div>',
  );
  writeFileSync(join(webDir, 'assets', 'app-abc123.js'), 'console.log(1)');

  const config = loadConfig({
    ADO_ORG: 'contoso',
    ADO_PROJECT: 'Fabrikam Web',
    DATA_DIR: join(root, 'data'),
    WEB_DIR: webDir,
    ACCESS_CODE: CODE,
    LOG_LEVEL: 'silent',
  } as unknown as NodeJS.ProcessEnv);
  const secrets = loadAccessSecrets(config.dataDir, config.accessCodeOverride);
  app = await buildApp(createContainer(config, { tokens, http }), secrets);
});

afterAll(async () => {
  await app.close();
  rmSync(root, { recursive: true, force: true });
});

// Login is rate limited (8/min), so sign in once and reuse the cookie.
let sessionCookie: string | undefined;
async function signIn(): Promise<string> {
  if (sessionCookie) return sessionCookie;
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { code: GROUPED },
  });
  const cookie = response.cookies.find((c) => c.name === 'pocket_session');
  if (!cookie) throw new Error(`No session cookie: ${response.body}`);
  sessionCookie = `pocket_session=${cookie.value}`;
  return sessionCookie;
}

describe('access gate', () => {
  it('reports an anonymous browser as signed out without needing a session', async () => {
    const response = await app.inject({ url: '/api/session' });
    expect(response.json()).toEqual({ authenticated: false, organization: 'contoso' });
  });

  it('blocks API calls without a session', async () => {
    const response = await app.inject({ url: '/api/projects' });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('ACCESS_DENIED');
  });

  it('rejects a wrong code and accepts the right one regardless of typing format', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { code: 'WRONG-CODE-0000' },
    });
    expect(bad.statusCode).toBe(401);
    expect(bad.json().error.code).toBe('BAD_CODE');

    const good = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { code: ` ${GROUPED.toLowerCase()} ` },
    });
    expect(good.statusCode).toBe(200);
    const cookie = good.cookies.find((c) => c.name === 'pocket_session');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' });
  });

  it('recognises the session afterwards', async () => {
    const cookie = await signIn();
    const response = await app.inject({ url: '/api/session', headers: { cookie } });
    expect(response.json().authenticated).toBe(true);
  });

  it('refuses mutations that lack the CSRF marker', async () => {
    const cookie = await signIn();
    const blocked = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().error.code).toBe('CSRF_BLOCKED');

    const allowed = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie, [API_HEADERS.csrf]: '1' },
    });
    expect(allowed.statusCode).toBe(200);
  });

  // Fastify decodes the path before routing, so an encoded "/api" must not slip past the gate.
  it.each(['/%61pi/projects', '/%41pi/projects', '/api/%70rojects', '/%61pi/%70rojects'])(
    'cannot be bypassed with an encoded path (%s)',
    async (url) => {
      const anonymous = await app.inject({ url });
      expect(anonymous.statusCode).not.toBe(200);
      expect(anonymous.body).not.toContain('Fabrikam Web');
      expect(anonymous.headers['cache-control']).toBe('no-store');
    },
  );

  it('still enforces the CSRF marker on encoded mutation paths', async () => {
    const cookie = await signIn();
    const blocked = await app.inject({
      method: 'POST',
      url: '/%61pi/auth/logout',
      headers: { cookie },
    });
    expect(blocked.statusCode).toBe(403);
  });

  it('rejects an undecodable path instead of serving it', async () => {
    const response = await app.inject({ url: '/%E0%A4%A' });
    expect(response.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('marks the session cookie Secure when a tunnel on this PC says the browser used https', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { code: GROUPED },
      headers: { 'x-forwarded-proto': 'https' },
    });
    expect(response.cookies.find((c) => c.name === 'pocket_session')).toMatchObject({
      secure: true,
    });
  });

  it('ignores forwarded headers from other devices on the network', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { code: GROUPED },
      headers: { 'x-forwarded-proto': 'https', 'x-forwarded-for': '203.0.113.9' },
      remoteAddress: '192.168.1.50',
    });
    const cookie = response.cookies.find((c) => c.name === 'pocket_session');
    expect(cookie?.secure).toBeFalsy();
  });

  it('signs in from the QR magic link and bounces a bad one back to the code screen', async () => {
    const ok = await app.inject({ url: `/login?code=${GROUPED}` });
    expect(ok.statusCode).toBe(303);
    expect(ok.headers.location).toBe('/');
    expect(ok.cookies.some((c) => c.name === 'pocket_session')).toBe(true);

    const bad = await app.inject({ url: '/login?code=NOPE' });
    expect(bad.statusCode).toBe(303);
    expect(bad.headers.location).toBe('/?login=failed');
    expect(bad.cookies).toHaveLength(0);
  });
});

describe('API behaviour', () => {
  it('serves data with no-store caching and security headers', async () => {
    const cookie = await signIn();
    const response = await app.inject({ url: '/api/projects', headers: { cookie } });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([expect.objectContaining({ id: 'p1', name: 'Fabrikam Web' })]);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('forgets cached details on request, behind the session and request marker', async () => {
    const cookie = await signIn();
    await app.inject({ url: '/api/projects', headers: { cookie } }); // warm
    const before = seen.length;
    await app.inject({ url: '/api/projects', headers: { cookie } });
    expect(seen.length).toBe(before); // served from the cache

    const unmarked = await app.inject({
      method: 'POST',
      url: '/api/cache/refresh',
      headers: { cookie },
    });
    expect(unmarked.statusCode).toBe(403);
    const refreshed = await app.inject({
      method: 'POST',
      url: '/api/cache/refresh',
      headers: { cookie, [API_HEADERS.csrf]: '1' },
    });
    expect(refreshed.statusCode).toBe(204);
    await app.inject({ url: '/api/projects', headers: { cookie } });
    expect(seen.length).toBe(before + 1);
  });

  it('maps Azure DevOps failures onto the error envelope', async () => {
    const cookie = await signIn();
    const response = await app.inject({
      url: '/api/project',
      headers: { cookie, [API_HEADERS.project]: 'Missing' },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error).toMatchObject({ code: 'ADO_NOT_FOUND', status: 404 });
    expect(response.json().error.message).toContain('TF200016');
  });

  it('validates query parameters before calling Azure DevOps', async () => {
    const cookie = await signIn();
    const before = seen.length;
    const response = await app.inject({
      url: '/api/workitems?limit=not-a-number',
      headers: { cookie },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDATION_ERROR');
    expect(seen.length).toBe(before);
  });

  it('rejects an oversized project header', async () => {
    const cookie = await signIn();
    const response = await app.inject({
      url: '/api/project',
      headers: { cookie, [API_HEADERS.project]: 'x'.repeat(65) },
    });
    expect(response.statusCode).toBe(400);
  });

  it('accepts the project as a query parameter for URLs a browser loads without headers, header first', async () => {
    const cookie = await signIn();
    const fromQuery = await app.inject({
      url: '/api/project?project=Missing',
      headers: { cookie },
    });
    expect(fromQuery.statusCode).toBe(404);

    const headerWins = await app.inject({
      url: '/api/project?project=Missing',
      headers: { cookie, [API_HEADERS.project]: 'Fabrikam Web' },
    });
    expect(headerWins.statusCode).toBe(200);
  });

  it('answers unknown API routes with JSON, not the web app', async () => {
    const cookie = await signIn();
    const response = await app.inject({
      url: '/api/nope',
      headers: { cookie, accept: 'text/html' },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('NOT_FOUND');
  });
});

describe('pull request description updates through the service and gateway', () => {
  const url = '/api/pullrequests/42/description';
  const expectedDescription = 'Original  \r\n';
  const headers = async (project = 'Mobile Apps') => ({
    cookie: await signIn(),
    [API_HEADERS.csrf]: '1',
    [API_HEADERS.project]: project,
  });

  it.each(['', '  **Updated**  \r\n<!-- metadata -->\n', 'x'.repeat(4000)])(
    'patches just the raw description in the target repository (case %#)',
    async (description) => {
      const before = seen.length;
      const response = await app.inject({
        method: 'PATCH',
        url,
        headers: await headers(),
        payload: { description, expectedDescription },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ description });
      const base = 'https://dev.azure.com/contoso/Mobile%20Apps/_apis/git';
      expect(seen.slice(before)).toEqual([
        { url: `${base}/pullrequests/42` },
        {
          method: 'PATCH',
          url: `${base}/repositories/target/pullrequests/42/`,
          body: { description },
        },
      ]);
    },
  );

  it('requires a session, CSRF marker, valid id and strict bounded input before any upstream calls', async () => {
    const before = seen.length;
    const payload = { description: 'New', expectedDescription };
    const request = { method: 'PATCH', url, payload } as const;
    expect((await app.inject(request)).statusCode).toBe(401);
    expect((await app.inject({ ...request, headers: { cookie: await signIn() } })).statusCode).toBe(
      403,
    );
    const authorized = { ...request, headers: await headers() };
    expect((await app.inject({ ...authorized, url: url.replace('42', '0') })).statusCode).toBe(400);
    for (const body of [
      { description: 'New' },
      { expectedDescription },
      { ...payload, description: null },
      { ...payload, description: 'x'.repeat(4001) },
      { ...payload, title: 'Changed', status: 'completed' },
    ]) {
      expect((await app.inject({ ...authorized, payload: body })).statusCode).toBe(400);
    }
    expect(seen.length).toBe(before);
  });

  it('skips unchanged writes and refuses stale or inactive edits', async () => {
    const before = seen.length;
    for (const [project, description, original, status] of [
      ['Mobile', expectedDescription, expectedDescription, 200],
      ['Mobile', 'New', 'Original  \n', 409],
      ['Closed', 'New', expectedDescription, 409],
    ] as const) {
      const response = await app.inject({
        method: 'PATCH',
        url,
        headers: await headers(project),
        payload: { description, expectedDescription: original },
      });
      expect(response.statusCode).toBe(status);
    }
    expect(seen.slice(before).some((call) => call.method === 'PATCH')).toBe(false);
  });

  it('surfaces Azure DevOps permissions without attempting another write', async () => {
    const before = seen.length;
    const response = await app.inject({
      method: 'PATCH',
      url,
      headers: await headers('Restricted'),
      payload: { description: 'New', expectedDescription },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error).toMatchObject({
      code: 'ADO_FORBIDDEN',
      message: 'Permission denied.',
    });
    expect(seen.slice(before).filter((call) => call.method === 'PATCH')).toHaveLength(1);
  });
});

describe('web app hosting', () => {
  it('serves the shell and falls back to it for client-side routes', async () => {
    const root = await app.inject({ url: '/', headers: { accept: 'text/html' } });
    expect(root.statusCode).toBe(200);
    expect(root.body).toContain('<div id="root">');
    expect(root.headers['cache-control']).toBe('no-cache');

    const deep = await app.inject({
      url: '/code/pr/42?tab=files',
      headers: { accept: 'text/html' },
    });
    expect(deep.statusCode).toBe(200);
    expect(deep.body).toContain('<div id="root">');
  });

  it('caches hashed assets forever but never the shell', async () => {
    const asset = await app.inject({ url: '/assets/app-abc123.js' });
    expect(asset.statusCode).toBe(200);
    expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('returns 404 for a missing file that is not a page request', async () => {
    const response = await app.inject({ url: '/assets/missing.js' });
    expect(response.statusCode).toBe(404);
  });
});
