import { describe, expect, it, vi, type Mock } from 'vitest';
import { CachingTokenProvider } from './caching-token-provider';
import type { AccessToken, TokenProvider } from './token-provider';

const token = (expiresOn: number, value = 't'): AccessToken => ({
  scheme: 'Bearer',
  value,
  expiresOn,
});

function fakeProvider(
  ...tokens: AccessToken[]
): TokenProvider & { getToken: Mock<() => Promise<AccessToken>>; invalidate: Mock<() => void> } {
  const getToken = vi.fn<() => Promise<AccessToken>>();
  tokens.forEach((t) => getToken.mockResolvedValueOnce(t));
  return { getToken, invalidate: vi.fn() };
}

describe('CachingTokenProvider', () => {
  it('reuses a token that is not near expiry', async () => {
    const inner = fakeProvider(token(10 * 60_000));
    const cache = new CachingTokenProvider(inner, 60_000, () => 0);

    await cache.getToken();
    await cache.getToken();
    expect(inner.getToken).toHaveBeenCalledTimes(1);
  });

  it('refreshes inside the safety margin', async () => {
    let now = 0;
    const inner = fakeProvider(token(10 * 60_000, 'old'), token(20 * 60_000, 'new'));
    const cache = new CachingTokenProvider(inner, 5 * 60_000, () => now);

    expect((await cache.getToken()).value).toBe('old');
    now = 6 * 60_000;
    expect((await cache.getToken()).value).toBe('new');
  });

  it('collapses concurrent refreshes into one call', async () => {
    const inner = fakeProvider(token(10 * 60_000));
    const cache = new CachingTokenProvider(inner, 0, () => 0);

    await Promise.all([cache.getToken(), cache.getToken(), cache.getToken()]);
    expect(inner.getToken).toHaveBeenCalledTimes(1);
  });

  it('forgets everything on invalidate, including the wrapped provider', async () => {
    const inner = fakeProvider(token(10 * 60_000, 'a'), token(10 * 60_000, 'b'));
    const cache = new CachingTokenProvider(inner, 0, () => 0);

    await cache.getToken();
    cache.invalidate();
    expect((await cache.getToken()).value).toBe('b');
    expect(inner.invalidate).toHaveBeenCalledTimes(1);
  });

  it('does not stay stuck after a failed refresh', async () => {
    const inner = {
      getToken: vi
        .fn()
        .mockRejectedValueOnce(new Error('az down'))
        .mockResolvedValueOnce(token(10 * 60_000)),
      invalidate: vi.fn(),
    };
    const cache = new CachingTokenProvider(inner, 0, () => 0);

    await expect(cache.getToken()).rejects.toThrow('az down');
    await expect(cache.getToken()).resolves.toMatchObject({ value: 't' });
  });
});
