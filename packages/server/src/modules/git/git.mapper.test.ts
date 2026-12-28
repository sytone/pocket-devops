import { describe, expect, it } from 'vitest';
import {
  applyBranchStat,
  changePath,
  findChange,
  mapChange,
  mapFileChanges,
  mapChangeType,
  mapRef,
  mapTreeEntry,
  sortTree,
  toDiffInput,
} from './git.mapper';
import type { RawGitChange } from './raw-types';

const change = (
  changeType: string,
  item: Partial<RawGitChange['item']> = {},
  extra: Partial<RawGitChange> = {},
): RawGitChange => ({
  changeType,
  item: { objectId: 'NEW', path: '/a.ts', ...item },
  ...extra,
});

describe('mapChangeType', () => {
  it.each([
    ['add', 'add'],
    ['edit', 'edit'],
    ['delete', 'delete'],
    ['rename', 'rename'],
    ['edit, rename', 'rename'],
    ['Add', 'add'],
    ['undelete', 'delete'],
    ['', 'other'],
    [undefined, 'other'],
    ['property', 'other'],
  ] as const)('%s → %s', (raw, expected) => {
    expect(mapChangeType(raw)).toBe(expected);
  });
});

describe('toDiffInput', () => {
  it('compares old and new blobs for an edit', () => {
    expect(toDiffInput(change('edit', { originalObjectId: 'OLD' }), '/a.ts')).toMatchObject({
      oldObjectId: 'OLD',
      newObjectId: 'NEW',
      changeType: 'edit',
    });
  });

  it('has no old side for an add and no new side for a delete', () => {
    expect(toDiffInput(change('add'), '/a.ts')).toMatchObject({
      oldObjectId: undefined,
      newObjectId: 'NEW',
    });
    expect(toDiffInput(change('delete', { originalObjectId: 'OLD' }), '/a.ts')).toMatchObject({
      oldObjectId: 'OLD',
      newObjectId: undefined,
    });
  });

  it('falls back to the item itself for deleted blobs ADO reports without an original id', () => {
    expect(toDiffInput(change('delete'), '/a.ts')).toMatchObject({
      oldObjectId: 'NEW',
      newObjectId: undefined,
    });
  });

  it('carries the original path of a rename', () => {
    expect(
      toDiffInput(
        change('rename', { originalObjectId: 'OLD' }, { sourceServerItem: '/old.ts' }),
        '/a.ts',
      ).originalPath,
    ).toBe('/old.ts');
  });
});

describe('mapChange / mapTreeEntry', () => {
  it('detects folders from either flag', () => {
    expect(mapChange(change('edit', { isFolder: true }))!.isFolder).toBe(true);
    expect(mapChange(change('edit', { gitObjectType: 'tree' }))!.isFolder).toBe(true);
    expect(mapChange(change('edit'))!.isFolder).toBe(false);
  });

  it('names tree entries by their last path segment', () => {
    expect(mapTreeEntry({ objectId: '1', path: '/src/app/main.ts', size: 10 })).toMatchObject({
      name: 'main.ts',
      isFolder: false,
      size: 10,
    });
    expect(mapTreeEntry({ objectId: '1', path: '/', gitObjectType: 'tree' })).toMatchObject({
      name: '/',
      isFolder: true,
    });
  });

  it('lists folders first, then files, case-insensitively', () => {
    const entry = (name: string, isFolder: boolean) =>
      mapTreeEntry({ objectId: name, path: `/${name}`, isFolder });
    const sorted = sortTree([
      entry('b.ts', false),
      entry('Zeta', true),
      entry('A.ts', false),
      entry('alpha', true),
    ]);
    expect(sorted.map((e) => e.name)).toEqual(['alpha', 'Zeta', 'A.ts', 'b.ts']);
  });
});

describe('refs', () => {
  it('shortens ref names and flags the default branch', () => {
    expect(mapRef({ name: 'refs/heads/main', objectId: 'x' }, 'main')).toMatchObject({
      name: 'main',
      isDefault: true,
    });
    expect(mapRef({ name: 'refs/heads/dev', objectId: 'x' }, 'main').isDefault).toBe(false);
    expect(mapRef({ name: 'refs/heads/dev', objectId: 'x' }).isDefault).toBe(false);
  });

  it('adds ahead/behind and the first line of the last commit message', () => {
    const ref = applyBranchStat(mapRef({ name: 'refs/heads/dev', objectId: 'x' }, 'main'), {
      name: 'dev',
      aheadCount: 2,
      behindCount: 10,
      commit: {
        commitId: 'c',
        comment: 'Fix meter\n\nLong body',
        author: { name: 'Ada', date: '2026-01-01T00:00:00Z' },
      },
    });
    expect(ref).toMatchObject({
      aheadCount: 2,
      behindCount: 10,
      lastCommitMessage: 'Fix meter',
      lastCommitAuthor: 'Ada',
      lastCommitDate: '2026-01-01T00:00:00Z',
    });
  });
});

describe('change paths', () => {
  const deleted = change(
    'delete',
    { path: null, objectId: undefined, originalObjectId: 'OLD' },
    { originalPath: '/gone.ts' },
  );

  it('uses the new path first, so renames keep their new name', () => {
    expect(changePath(change('rename', {}, { originalPath: '/old.ts' }))).toBe('/a.ts');
  });

  it('uses the old path for a deletion sent with path null and no new blob', () => {
    expect(changePath(deleted)).toBe('/gone.ts');
    expect(toDiffInput(deleted, '/gone.ts')).toMatchObject({
      oldObjectId: 'OLD',
      newObjectId: undefined,
    });
  });

  it('never invents a path: null-only or blank entries are not listed and never match a lookup', () => {
    const pathless = change('edit', { path: null });
    const blank = change('edit', { path: '  ' }, { originalPath: '' });
    const later = change('edit', { path: '/later.ts' });
    expect(changePath(pathless)).toBeUndefined();
    expect(mapFileChanges([pathless, blank, deleted, later]).map((c) => c.path)).toEqual([
      '/gone.ts',
      '/later.ts',
    ]);
    expect(findChange([pathless, blank, later], (p) => p === '/' || p === '')).toBeUndefined();
    expect(findChange([pathless, deleted, later], (p) => p === '/later.ts')?.change).toBe(later);
  });
});
