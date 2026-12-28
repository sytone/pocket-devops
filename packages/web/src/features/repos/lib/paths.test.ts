import { describe, expect, it } from 'vitest';
import type { TreeEntry } from '@pocket/shared';
import {
  breadcrumbs,
  filterEntries,
  findReadme,
  isRoot,
  joinPath,
  looksLikeFolder,
  nameOf,
  normalizePath,
  parentPath,
  resolveRelativePath,
  sortEntries,
} from './paths';

const entry = (name: string, isFolder = false, dir = ''): TreeEntry => ({
  name,
  path: `${dir}/${name}`,
  isFolder,
  objectId: name,
});

describe('normalizePath', () => {
  it('roots, collapses and resolves segments', () => {
    expect(normalizePath(undefined)).toBe('/');
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('src//a/../b/')).toBe('/src/b');
    expect(normalizePath('./a/./b')).toBe('/a/b');
  });

  it('cannot climb above the root', () => {
    expect(normalizePath('../../x')).toBe('/x');
  });
});

describe('path helpers', () => {
  it('finds names and parents', () => {
    expect(nameOf('/src/app/main.ts')).toBe('main.ts');
    expect(nameOf('/')).toBe('');
    expect(parentPath('/src/app/main.ts')).toBe('/src/app');
    expect(parentPath('/src')).toBe('/');
    expect(parentPath('/')).toBe('/');
  });

  it('joins and detects the root', () => {
    expect(joinPath('/src', 'app', 'a.ts')).toBe('/src/app/a.ts');
    expect(joinPath('/', 'a')).toBe('/a');
    expect(isRoot('/')).toBe(true);
    expect(isRoot('//')).toBe(true);
    expect(isRoot('/a')).toBe(false);
  });
});

describe('breadcrumbs', () => {
  it('starts at the root crumb', () => {
    expect(breadcrumbs('/', 'repo')).toEqual([{ name: 'repo', path: '/' }]);
  });

  it('accumulates a path per folder', () => {
    expect(breadcrumbs('/src/app', 'repo')).toEqual([
      { name: 'repo', path: '/' },
      { name: 'src', path: '/src' },
      { name: 'app', path: '/src/app' },
    ]);
  });

  it('tolerates a missing leading slash and a trailing one', () => {
    expect(breadcrumbs('src/app/', 'r').map((crumb) => crumb.path)).toEqual([
      '/',
      '/src',
      '/src/app',
    ]);
  });
});

describe('resolveRelativePath', () => {
  it('resolves against the folder of the markdown file', () => {
    expect(resolveRelativePath('/docs', 'img/a.png')).toBe('/docs/img/a.png');
    expect(resolveRelativePath('/docs', './img/a.png')).toBe('/docs/img/a.png');
    expect(resolveRelativePath('/docs/guide', '../a.md')).toBe('/docs/a.md');
  });

  it('treats a leading slash as the repository root', () => {
    expect(resolveRelativePath('/docs', '/src/a.cs')).toBe('/src/a.cs');
  });

  it('drops queries and fragments and decodes escapes', () => {
    expect(resolveRelativePath('/', 'a%20b.md#section')).toBe('/a b.md');
    expect(resolveRelativePath('/', 'a.md?plain=1')).toBe('/a.md');
  });

  it('returns nothing for fragment-only targets and survives bad escapes', () => {
    expect(resolveRelativePath('/', '#top')).toBeUndefined();
    expect(resolveRelativePath('/', '100%.md')).toBe('/100%.md');
  });
});

describe('looksLikeFolder', () => {
  const siblings = [entry('docs', true), entry('NOTICE'), entry('src', true)];

  it('prefers the real listing', () => {
    expect(looksLikeFolder('/docs', 'docs', siblings)).toBe(true);
    expect(looksLikeFolder('/NOTICE', 'NOTICE', siblings)).toBe(false);
  });

  it('uses a trailing slash, then the extension', () => {
    expect(looksLikeFolder('/a/b', 'a/b/')).toBe(true);
    expect(looksLikeFolder('/a/b.md', 'a/b.md')).toBe(false);
    expect(looksLikeFolder('/a/b', 'a/b')).toBe(true);
  });

  it('knows conventional extensionless files', () => {
    expect(looksLikeFolder('/LICENSE', 'LICENSE')).toBe(false);
    expect(looksLikeFolder('/.gitignore', '.gitignore')).toBe(false);
    expect(looksLikeFolder('/.github', '.github')).toBe(true);
  });
});

describe('findReadme', () => {
  it('picks README.md case-insensitively', () => {
    expect(findReadme([entry('a.txt'), entry('readme.md')])?.name).toBe('readme.md');
  });

  it('prefers .md over other markdown spellings and ignores folders and plain text', () => {
    expect(findReadme([entry('README.markdown'), entry('README.md')])?.name).toBe('README.md');
    expect(findReadme([entry('README.md', true)])).toBeUndefined();
    expect(findReadme([entry('README.txt'), entry('README')])).toBeUndefined();
    expect(findReadme([])).toBeUndefined();
  });
});

describe('sortEntries and filterEntries', () => {
  it('lists folders first, then files in natural order', () => {
    const sorted = sortEntries([
      entry('b.txt'),
      entry('file10.txt'),
      entry('file2.txt'),
      entry('Zed', true),
      entry('alpha', true),
    ]);
    expect(sorted.map((e) => e.name)).toEqual(['alpha', 'Zed', 'b.txt', 'file2.txt', 'file10.txt']);
  });

  it('filters by name ignoring case', () => {
    const entries = [entry('Program.cs'), entry('readme.md')];
    expect(filterEntries(entries, 'PROG').map((e) => e.name)).toEqual(['Program.cs']);
    expect(filterEntries(entries, '  ')).toHaveLength(2);
  });
});
