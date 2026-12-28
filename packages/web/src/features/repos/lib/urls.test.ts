import { describe, expect, it } from 'vitest';
import {
  apiBase,
  commitUrl,
  compareUrl,
  fileUrl,
  parseLine,
  parseTab,
  rawFileUrl,
  repoUrl,
} from './urls';

describe('repoUrl', () => {
  it('is bare for the default view', () => {
    expect(repoUrl('storefront')).toBe('/code/repos/storefront');
    expect(repoUrl('storefront', { tab: 'files', path: '/' })).toBe('/code/repos/storefront');
  });

  it('encodes the repository name', () => {
    expect(repoUrl('my repo/x')).toBe('/code/repos/my%20repo%2Fx');
  });

  it('adds only the parameters that differ from the default', () => {
    const url = repoUrl('r', { tab: 'commits', ref: { kind: 'tag', name: 'v1' }, path: 'src/a' });
    const [path, query] = url.split('?');
    expect(path).toBe('/code/repos/r');
    const params = new URLSearchParams(query);
    expect(params.get('tab')).toBe('commits');
    expect(params.get('ref')).toBe('tag:v1');
    expect(params.get('path')).toBe('/src/a');
  });
});

describe('fileUrl', () => {
  it('carries path, ref and line', () => {
    const url = new URL(
      fileUrl('r', 'src/a.ts', { ref: { kind: 'branch', name: 'dev/x' }, line: 12 }),
      'http://x',
    );
    expect(url.pathname).toBe('/code/repos/r/file');
    expect(url.searchParams.get('path')).toBe('/src/a.ts');
    expect(url.searchParams.get('ref')).toBe('dev/x');
    expect(url.searchParams.get('line')).toBe('12');
  });

  it('skips a missing or invalid line', () => {
    expect(fileUrl('r', '/a', { line: 0 })).toBe('/code/repos/r/file?path=%2Fa');
  });
});

describe('commitUrl and compareUrl', () => {
  it('builds detail routes', () => {
    expect(commitUrl('r', 'abc')).toBe('/code/repos/r/commit/abc');
    const url = new URL(compareUrl('r', 'main', 'dev/x'), 'http://x');
    expect(url.searchParams.get('base')).toBe('main');
    expect(url.searchParams.get('target')).toBe('dev/x');
    expect(compareUrl('r')).toBe('/code/repos/r/compare');
  });
});

describe('rawFileUrl', () => {
  it('targets the raw endpoint for the same ref', () => {
    const url = new URL(
      rawFileUrl('my repo', '/img/a.png', { kind: 'tag', name: 'v1' }, true),
      'http://x',
    );
    expect(url.pathname).toBe(`${apiBase('my repo')}/raw`);
    expect(url.searchParams.get('path')).toBe('/img/a.png');
    expect(url.searchParams.get('version')).toBe('v1');
    expect(url.searchParams.get('versionType')).toBe('tag');
    expect(url.searchParams.get('download')).toBe('1');
  });

  it('omits the version for the default branch', () => {
    expect(rawFileUrl('r', '/a.png')).toBe('/api/repos/r/raw?path=%2Fa.png');
  });
});

describe('parseTab', () => {
  it('falls back to files', () => {
    expect(parseTab('branches')).toBe('branches');
    expect(parseTab('nonsense')).toBe('files');
    expect(parseTab(null)).toBe('files');
  });
});

describe('parseLine', () => {
  it('accepts positive whole numbers only', () => {
    expect(parseLine('42')).toBe(42);
    expect(parseLine(' 7 ')).toBe(7);
    for (const bad of [
      '0',
      '-3',
      '3.5',
      'abc',
      '',
      null,
      undefined,
      '1e3',
      '99999999999999999999',
    ]) {
      expect(parseLine(bad)).toBeUndefined();
    }
  });
});
