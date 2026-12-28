import { describe, expect, it, vi } from 'vitest';
import type { TrafficObservation } from '../traffic/traffic-recorder';
import { CacheFactory, type CachePolicy } from './cache-policy';
import { CredentialScope } from './token/credential-scope';
import type { AccessToken } from './token/token-provider';
import { readSubjectFromJwt } from './token/az-cli-token-provider';

const policy: CachePolicy = { name: 'test', ttlMs: 1000, maxEntries: 10 };

function setup(initial: Partial<AccessToken> = { subject: 'tenant:alice' }) {
  let token: AccessToken = { scheme: 'Bearer', value: 'v1', expiresOn: 0, ...initial };
  const inner = { getToken: async () => token, invalidate: vi.fn() };
  const scope = new CredentialScope(inner);
  const observed: TrafficObservation[] = [];
  let time = 0;
  const caches = new CacheFactory(
    scope,
    { record: (o) => void observed.push(o), close: async () => {} },
    () => time,
  );
  return {
    scope,
    inner,
    observed,
    cache: caches.create<string>(policy),
    caches,
    setToken: (next: Partial<AccessToken>) => (token = { ...token, ...next }),
    advance: (ms: number) => (time += ms),
  };
}

describe('CredentialScope', () => {
  it('keys by the stable subject, never by the display name', async () => {
    const { scope, setToken } = setup({ subject: 'tenant:alice', user: 'Sam', value: 'v1' });
    const alice = await scope.key();
    setToken({ value: 'v2' });
    expect(await scope.key()).toBe(alice);
    setToken({ subject: 'tenant:bob' });
    expect(await scope.key()).not.toBe(alice);
  });

  it('falls back to the credential itself when no subject is proven', async () => {
    const { scope, setToken } = setup({ subject: undefined, user: 'PAT', value: 'one' });
    const first = await scope.key();
    setToken({ value: 'two' });
    expect(await scope.key()).not.toBe(first);
  });

  it('starts a new scope whenever the credential is invalidated (a 401)', async () => {
    const { scope, inner } = setup();
    const before = await scope.key();
    scope.invalidate();
    expect(inner.invalidate).toHaveBeenCalledOnce();
    expect(await scope.key()).not.toBe(before);
  });

  it('reads tenant and object id from an az CLI token, only when both are present', () => {
    const jwt = (claims: object) =>
      `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`;
    expect(readSubjectFromJwt(jwt({ tid: 'T', oid: 'O', upn: 'a@b' }))).toBe('t:o');
    expect(readSubjectFromJwt(jwt({ upn: 'a@b' }))).toBeUndefined();
    expect(readSubjectFromJwt('not a jwt')).toBeUndefined();
  });
});

describe('PolicyCache', () => {
  it('reuses a value within its window and reloads after it', async () => {
    const { cache, advance } = setup();
    const load = vi.fn(async () => 'v');
    await cache.getOrLoad('k', load);
    advance(999);
    await cache.getOrLoad('k', load);
    expect(load).toHaveBeenCalledTimes(1);
    advance(2);
    await cache.getOrLoad('k', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('keeps variants apart and coalesces concurrent loads of one key', async () => {
    const { cache } = setup();
    const load = vi.fn(async () => 'v');
    await Promise.all([cache.getOrLoad('a', load), cache.getOrLoad('a', load)]);
    await cache.getOrLoad('b', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('never serves one principal what was cached for another', async () => {
    const { cache, setToken } = setup();
    await cache.getOrLoad('me', async () => 'alice');
    setToken({ subject: 'tenant:bob' });
    expect(await cache.getOrLoad('me', async () => 'bob')).toBe('bob');
  });

  it('drops cached data when Azure DevOps rejects the credential', async () => {
    const { cache, scope } = setup();
    await cache.getOrLoad('me', async () => 'old');
    scope.invalidate();
    expect(await cache.getOrLoad('me', async () => 'new')).toBe('new');
  });

  it('does not cache failures', async () => {
    const { cache } = setup();
    await expect(cache.getOrLoad('k', () => Promise.reject(new Error('down')))).rejects.toThrow();
    expect(await cache.getOrLoad('k', async () => 'ok')).toBe('ok');
  });

  it('invalidates one key in every scope and leaves the others', async () => {
    const { cache } = setup();
    await cache.getOrLoad('p1', async () => 'one');
    await cache.getOrLoad('p2', async () => 'two');
    cache.invalidate('p1');
    expect(await cache.getOrLoad('p1', async () => 'fresh')).toBe('fresh');
    expect(await cache.getOrLoad('p2', async () => 'unused')).toBe('two');
  });

  it('records reuses under the policy name, and nothing for loads', async () => {
    const { cache, observed } = setup();
    await cache.getOrLoad('k', async () => 'v');
    expect(observed).toEqual([]);
    await cache.getOrLoad('k', async () => 'v');
    expect(observed).toEqual([
      expect.objectContaining({ outcome: 'hit', kind: 'cache', policy: 'test' }),
    ]);
  });

  it('stores known values under the current scope, and quietly skips them without a credential', async () => {
    const { cache, inner } = setup();
    await cache.setMany([['a', 'known']]);
    expect(await cache.getOrLoad('a', async () => 'loaded')).toBe('known');

    inner.getToken = () => Promise.reject(new Error('signed out'));
    await expect(cache.setMany([['b', 'known']])).resolves.toBeUndefined();
  });

  it('does not record joining a load that then fails as a reuse', async () => {
    const { cache, observed } = setup();
    let fail!: (error: Error) => void;
    const first = cache.getOrLoad('k', () => new Promise<string>((_, reject) => (fail = reject)));
    const joined = cache.getOrLoad('k', async () => 'unused');
    await vi.waitFor(() => expect(fail).toBeDefined());
    fail(new Error('down'));
    await expect(first).rejects.toThrow('down');
    await expect(joined).rejects.toThrow('down');
    expect(observed).toEqual([]);
  });

  it('clears every cache it created', async () => {
    const { cache, caches } = setup();
    await cache.getOrLoad('k', async () => 'old');
    caches.clearAll();
    expect(await cache.getOrLoad('k', async () => 'new')).toBe('new');
  });
});
