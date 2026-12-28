import { describe, expect, it } from 'vitest';
import { SessionTokens, safeEqual } from './session-tokens';

const key = Buffer.from('test-signing-key');

describe('SessionTokens', () => {
  it('accepts a token it issued', () => {
    const tokens = new SessionTokens(key);
    expect(tokens.verify(tokens.issue())).toBe(true);
  });

  it('rejects missing, malformed and tampered tokens', () => {
    const tokens = new SessionTokens(key);
    const [expires, signature] = tokens.issue().split('.') as [string, string];

    expect(tokens.verify(undefined)).toBe(false);
    expect(tokens.verify('')).toBe(false);
    expect(tokens.verify('garbage')).toBe(false);
    expect(tokens.verify(`${expires}.`)).toBe(false);
    expect(tokens.verify(`${Number(expires) + 1_000}.${signature}`)).toBe(false);
    expect(tokens.verify(`${expires}.${signature.slice(0, -2)}AA`)).toBe(false);
  });

  it('rejects tokens signed with another key (a changed access code revokes sessions)', () => {
    const issued = new SessionTokens(key).issue();
    expect(new SessionTokens(Buffer.from('other-key')).verify(issued)).toBe(false);
  });

  it('expires tokens', () => {
    let now = 1_000_000;
    const tokens = new SessionTokens(key, 60_000, () => now);
    const token = tokens.issue();

    now += 59_000;
    expect(tokens.verify(token)).toBe(true);
    now += 2_000;
    expect(tokens.verify(token)).toBe(false);
  });

  it('reports its lifetime for the cookie', () => {
    expect(new SessionTokens(key, 90_000).maxAgeSeconds).toBe(90);
  });
});

describe('safeEqual', () => {
  it('compares without throwing on different lengths', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});
