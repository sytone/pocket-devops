import { describe, expect, it } from 'vitest';
import { parseCompare, serializeCompare, swapRefs } from './compare';

const SHA = 'a'.repeat(40);

describe('parseCompare', () => {
  it('defaults the base to the default branch and leaves the target empty', () => {
    expect(parseCompare(new URLSearchParams(''), 'main')).toEqual({
      base: { kind: 'branch', name: 'main' },
      target: undefined,
    });
    expect(parseCompare(new URLSearchParams(''), undefined)).toEqual({
      base: undefined,
      target: undefined,
    });
  });

  it('reads branches and full commit ids', () => {
    const refs = parseCompare(new URLSearchParams(`base=release/1.0&target=${SHA}`), 'main');
    expect(refs.base).toEqual({ kind: 'branch', name: 'release/1.0' });
    expect(refs.target).toEqual({ kind: 'commit', name: SHA });
  });
});

describe('serializeCompare and swapRefs', () => {
  it('round-trips and omits missing refs', () => {
    const refs = parseCompare(new URLSearchParams('base=main&target=feature%2Fx'), 'main');
    expect(serializeCompare(refs).toString()).toBe('base=main&target=feature%2Fx');
    expect(serializeCompare({ base: refs.base, target: undefined }).toString()).toBe('base=main');
  });

  it('swaps base and target', () => {
    const swapped = swapRefs(parseCompare(new URLSearchParams('base=a&target=b'), 'main'));
    expect(serializeCompare(swapped).toString()).toBe('base=b&target=a');
  });
});
