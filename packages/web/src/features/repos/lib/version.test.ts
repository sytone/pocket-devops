import { describe, expect, it } from 'vitest';
import {
  formatRef,
  isFullSha,
  normalizeSelection,
  parseRef,
  refKey,
  refLabel,
  shortSha,
  toVersionParams,
} from './version';

const SHA = '2e0d7d8349aa0e428fe4a2d0c3583812f345975c';

describe('parseRef', () => {
  it('treats nothing as the default branch', () => {
    expect(parseRef(undefined)).toBeUndefined();
    expect(parseRef('')).toBeUndefined();
    expect(parseRef('   ')).toBeUndefined();
  });

  it('reads plain text as a branch, keeping slashes', () => {
    expect(parseRef('dev/avery/feature')).toEqual({ kind: 'branch', name: 'dev/avery/feature' });
  });

  it('reads tag and commit prefixes', () => {
    expect(parseRef('tag:0.1.531')).toEqual({ kind: 'tag', name: '0.1.531' });
    expect(parseRef(`commit:${SHA}`)).toEqual({ kind: 'commit', name: SHA });
  });

  it('treats a bare full sha as a commit and lower-cases it', () => {
    expect(parseRef(SHA.toUpperCase())).toEqual({ kind: 'commit', name: SHA });
  });

  it('does not treat a short sha as a commit', () => {
    expect(parseRef('2e0d7d83')).toEqual({ kind: 'branch', name: '2e0d7d83' });
  });

  it('understands full ref names', () => {
    expect(parseRef('refs/heads/main')).toEqual({ kind: 'branch', name: 'main' });
    expect(parseRef('refs/tags/v1')).toEqual({ kind: 'tag', name: 'v1' });
  });

  it('ignores prefixes without a name', () => {
    expect(parseRef('tag:')).toBeUndefined();
    expect(parseRef('refs/heads/')).toBeUndefined();
  });
});

describe('formatRef', () => {
  it('round-trips every kind', () => {
    for (const value of ['feature/x', 'tag:v1.2', SHA]) {
      expect(formatRef(parseRef(value))).toBe(value);
    }
  });

  it('omits the parameter when nothing is selected', () => {
    expect(formatRef(undefined)).toBeUndefined();
  });
});

describe('normalizeSelection', () => {
  it('drops the default branch so the URL follows the default', () => {
    expect(normalizeSelection({ kind: 'branch', name: 'main' }, 'main')).toBeUndefined();
  });

  it('keeps other branches, tags and a tag that shares the default branch name', () => {
    expect(normalizeSelection({ kind: 'branch', name: 'dev' }, 'main')).toEqual({
      kind: 'branch',
      name: 'dev',
    });
    expect(normalizeSelection({ kind: 'tag', name: 'main' }, 'main')).toEqual({
      kind: 'tag',
      name: 'main',
    });
  });
});

describe('toVersionParams', () => {
  it('sends nothing for the default branch', () => {
    expect(toVersionParams(undefined)).toEqual({});
  });

  it('maps each kind to the endpoint parameters', () => {
    expect(toVersionParams({ kind: 'tag', name: 'v1' })).toEqual({
      version: 'v1',
      versionType: 'tag',
    });
    expect(toVersionParams({ kind: 'commit', name: SHA })).toEqual({
      version: SHA,
      versionType: 'commit',
    });
    expect(toVersionParams({ kind: 'branch', name: 'dev' })).toEqual({
      version: 'dev',
      versionType: 'branch',
    });
  });
});

describe('labels and keys', () => {
  it('abbreviates commits only', () => {
    expect(refLabel({ kind: 'commit', name: SHA })).toBe('2e0d7d83');
    expect(refLabel({ kind: 'tag', name: 'v1' })).toBe('v1');
    expect(refLabel(undefined, 'main')).toBe('main');
    expect(refLabel(undefined)).toBe('Default branch');
  });

  it('builds distinct keys for distinct refs', () => {
    expect(refKey(undefined)).toBe('');
    expect(refKey({ kind: 'tag', name: 'x' })).not.toBe(refKey({ kind: 'branch', name: 'x' }));
  });

  it('validates sha length', () => {
    expect(isFullSha(SHA)).toBe(true);
    expect(isFullSha(shortSha(SHA))).toBe(false);
    expect(shortSha(SHA)).toHaveLength(8);
  });
});
