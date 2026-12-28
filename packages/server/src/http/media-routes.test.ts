import Fastify from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdoApiError } from '../core/errors';
import { AdoEndpoints } from '../core/http/ado-endpoints';
import type { AdoHttp, AdoRequest } from '../core/http/ado-http';
import { CredentialScope } from '../core/token/credential-scope';
import type { AccessToken } from '../core/token/token-provider';
import type { TrafficObservation } from '../traffic/traffic-recorder';
import { AvatarCache } from './avatar-cache';
import { registerErrorHandling } from './error-handler';
import { isAvatarUrl, MAX_AVATAR_BYTES, registerMediaRoutes } from './media-routes';

const AVATAR = 'https://dev.azure.com/contoso/_apis/GraphProfile/MemberAvatars/aad.abc';
const ATTACHMENT = 'https://dev.azure.com/contoso/_apis/wit/attachments/1?fileName=a.png';
const png = (bytes = 'PNGDATA', headers: Record<string, string> = {}) =>
  new Response(bytes, { headers: { 'content-type': 'image/png', ...headers } });

const closers: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
});

async function setup(respond: (request: AdoRequest) => Response | Promise<Response>) {
  let token: AccessToken = { scheme: 'Bearer', value: 't', expiresOn: 0, subject: 'tenant:alice' };
  const scope = new CredentialScope({ getToken: async () => token, invalidate: () => {} });
  const raw = vi.fn(async (request: AdoRequest) => respond(request));
  const http = { raw } as unknown as AdoHttp;
  const observed: TrafficObservation[] = [];
  const avatars = new AvatarCache(
    { name: 'avatars', ttlMs: 60_000, maxEntries: 10 },
    { maxBytes: 1024, maxItemBytes: 512 },
  );
  const app = Fastify();
  registerErrorHandling(app);
  registerMediaRoutes(app, {
    http,
    endpoints: new AdoEndpoints('contoso'),
    avatars,
    scope,
    traffic: { record: (o) => void observed.push(o), close: async () => {} },
  });
  await app.ready();
  closers.push(() => app.close());
  const get = (url: string, headers: Record<string, string> = {}) =>
    app.inject({ url: `/api/media?url=${encodeURIComponent(url)}`, headers });
  return {
    get,
    raw,
    observed,
    avatars,
    switchUser: () => (token = { ...token, subject: 'tenant:bob' }),
  };
}

describe('GET /api/media avatars', () => {
  it('serves repeat page loads from memory and lets the browser revalidate with an ETag', async () => {
    const { get, raw, observed } = await setup(() => png());
    const first = await get(AVATAR);
    expect(first.statusCode).toBe(200);
    expect(first.body).toBe('PNGDATA');
    // The browser must revalidate every time, so the server window and "Refresh" govern freshness.
    expect(first.headers['cache-control']).toBe('private, no-cache');
    expect(first.headers['content-security-policy']).toContain('sandbox');
    const etag = first.headers.etag as string;

    const second = await get(AVATAR);
    expect(second.body).toBe('PNGDATA');
    const revalidated = await get(AVATAR, { 'if-none-match': etag });
    expect(revalidated.statusCode).toBe(304);
    expect(raw).toHaveBeenCalledTimes(1);
    expect(raw.mock.calls[0]![0]).toMatchObject({ untracked: true });
    expect(observed.map((o) => o.outcome)).toEqual(['network', 'hit', 'hit']);
    expect(observed[0]).toMatchObject({ kind: 'avatar', result: expect.any(Buffer) });
  });

  it('coalesces simultaneous loads of one picture into one upstream call', async () => {
    const { get, raw } = await setup(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return png();
    });
    await Promise.all([get(AVATAR), get(AVATAR), get(AVATAR)]);
    expect(raw).toHaveBeenCalledTimes(1);
  });

  it('keeps pictures per credential scope', async () => {
    const { get, raw, switchUser } = await setup(() => png());
    await get(AVATAR);
    switchUser();
    await get(AVATAR);
    expect(raw).toHaveBeenCalledTimes(2);
  });

  it('does not cache failures, non-images or oversized pictures', async () => {
    let next: () => Response = () => {
      throw new AdoApiError(404, 'gone');
    };
    const { get, raw, observed, avatars } = await setup(() => next());
    expect((await get(AVATAR)).statusCode).toBe(404);
    expect(observed.at(-1)).toMatchObject({ outcome: 'error', status: 404 });

    next = () => new Response('<html>', { headers: { 'content-type': 'text/html' } });
    const page = await get(AVATAR);
    await get(AVATAR);
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.headers.etag).toBeUndefined();
    expect(observed.at(-1)).toMatchObject({ outcome: 'error', result: undefined });

    next = () => png('x'.repeat(600)); // over the per-item budget: served, not kept
    expect((await get(AVATAR)).body).toHaveLength(600);
    expect(avatars.size.entries).toBe(0);

    next = () => png('x', { 'content-length': String(MAX_AVATAR_BYTES + 1) });
    expect((await get(AVATAR)).statusCode).toBe(502);
    expect(raw).toHaveBeenCalledTimes(5);
  });

  it('does not let a load started before "Refresh" repopulate the cache or be joined', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let version = 'OLD';
    const { get, raw, avatars } = await setup(async () => {
      const body = version;
      if (body === 'OLD') await gate;
      return png(body);
    });
    const stale = get(AVATAR);
    await vi.waitFor(() => expect(raw).toHaveBeenCalledTimes(1));
    avatars.clear();
    version = 'NEW';
    const fresh = get(AVATAR); // must not join the old in-flight load
    expect((await fresh).body).toBe('NEW');
    release();
    expect((await stale).body).toBe('OLD');
    expect((await get(AVATAR)).body).toBe('NEW');
    expect(raw).toHaveBeenCalledTimes(2);
  });

  it('evicts the least recently used pictures to stay within the byte budget', async () => {
    const { get, avatars } = await setup((request) => png('y'.repeat(400) + request.url.slice(-1)));
    await get(`${AVATAR}1`);
    await get(`${AVATAR}2`);
    await get(`${AVATAR}3`);
    expect(avatars.size.entries).toBe(2);
    expect(avatars.size.bytes).toBeLessThanOrEqual(1024);
  });

  it('recognises avatars by their path, not by text in the query string', () => {
    expect(isAvatarUrl(AVATAR)).toBe(true);
    expect(isAvatarUrl(`${AVATAR}?size=2`)).toBe(true);
    expect(isAvatarUrl(`${ATTACHMENT}&x=/_apis/GraphProfile/MemberAvatars/a`)).toBe(false);
    expect(isAvatarUrl('https://dev.azure.com/contoso/_apis/graphprofile/other/a')).toBe(false);
    expect(isAvatarUrl('not a url')).toBe(false);
  });

  it('checks the allow-list before the cache, and streams other media uncached', async () => {
    const { get, raw } = await setup(() => png());
    expect((await get('https://evil.example/_apis/GraphProfile/x')).statusCode).toBe(400);
    expect(raw).not.toHaveBeenCalled();
    await get(ATTACHMENT);
    await get(ATTACHMENT);
    expect(raw).toHaveBeenCalledTimes(2);
    expect(raw.mock.calls[0]![0].untracked).toBeUndefined();
    const sneaky = `${ATTACHMENT}&note=/_apis/GraphProfile/MemberAvatars/x`;
    await get(sneaky);
    await get(sneaky);
    expect(raw).toHaveBeenCalledTimes(4);
  });
});
