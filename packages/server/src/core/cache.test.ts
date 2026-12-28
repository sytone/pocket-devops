import { describe, expect, it, vi } from 'vitest';
import { TtlCache } from './cache';

describe('TtlCache', () => {
  it('serves a cached value until it expires', async () => {
    let now = 1_000;
    const cache = new TtlCache<number>(100, 10, () => now);
    const loader = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    expect(await cache.getOrLoad('k', loader)).toBe(1);
    now += 99;
    expect(await cache.getOrLoad('k', loader)).toBe(1);
    now += 2;
    expect(await cache.getOrLoad('k', loader)).toBe(2);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('shares one in-flight load between concurrent callers', async () => {
    const cache = new TtlCache<string>(1_000);
    let resolve!: (value: string) => void;
    const loader = vi.fn(() => new Promise<string>((r) => (resolve = r)));

    const first = cache.getOrLoad('k', loader);
    const second = cache.getOrLoad('k', loader);
    resolve('done');

    expect(await Promise.all([first, second])).toEqual(['done', 'done']);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('does not cache failures', async () => {
    const cache = new TtlCache<string>(1_000);
    const loader = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('ok');

    await expect(cache.getOrLoad('k', loader)).rejects.toThrow('boom');
    expect(await cache.getOrLoad('k', loader)).toBe('ok');
  });

  it('evicts the oldest entry beyond its capacity', async () => {
    const cache = new TtlCache<number>(1_000, 2);
    await cache.getOrLoad('a', async () => 1);
    await cache.getOrLoad('b', async () => 2);
    await cache.getOrLoad('c', async () => 3);

    const reloadA = vi.fn().mockResolvedValue(10);
    expect(await cache.getOrLoad('a', reloadA)).toBe(10);
    expect(reloadA).toHaveBeenCalledTimes(1);
  });

  it('supports set, invalidate and clear', async () => {
    const cache = new TtlCache<number>(1_000);
    cache.set('a', 1);
    expect(await cache.getOrLoad('a', async () => 99)).toBe(1);
    cache.invalidate('a');
    expect(await cache.getOrLoad('a', async () => 99)).toBe(99);
    cache.clear();
    expect(await cache.getOrLoad('a', async () => 7)).toBe(7);
  });
});
