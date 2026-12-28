import { describe, expect, it } from 'vitest';
import { makeChange } from '../testing';
import {
  buildFileTree,
  changePresentation,
  countChanges,
  fileLabel,
  filterFiles,
  flattenTree,
  neighbours,
  orderedFiles,
  type TreeNode,
} from './files';

const changes = [
  makeChange('/src/app/main.ts'),
  makeChange('/src/app/util/format.ts', { changeType: 'add' }),
  makeChange('/src/app/util', { isFolder: true }),
  makeChange('/README.md'),
  makeChange('/docs/guide/intro.md', { changeType: 'delete' }),
  makeChange('/docs/guide/new-name.md', {
    changeType: 'rename',
    originalPath: '/docs/guide/old-name.md',
  }),
];

const names = (nodes: readonly TreeNode[]): string[] =>
  nodes.map((node) => `${node.kind === 'folder' ? 'd:' : 'f:'}${node.name}`);

describe('buildFileTree', () => {
  const tree = buildFileTree(changes);

  it('sorts folders before files and drops folder entries, which have no diff', () => {
    expect(names(tree)).toEqual(['d:docs/guide', 'd:src/app', 'f:README.md']);
  });

  it('merges chains of single-child folders into one row', () => {
    const docs = tree[0];
    expect(docs?.kind === 'folder' && names(docs.children)).toEqual([
      'f:intro.md',
      'f:new-name.md',
    ]);
  });

  it('counts files per folder including nested ones', () => {
    const src = tree[1];
    expect(src?.kind === 'folder' && src.fileCount).toBe(2);
  });

  it('is empty for no changes', () => {
    expect(buildFileTree([])).toEqual([]);
    expect(buildFileTree([makeChange('/only', { isFolder: true })])).toEqual([]);
  });
});

describe('flattenTree', () => {
  const tree = buildFileTree(changes);

  it('hides the contents of collapsed folders', () => {
    const rows = flattenTree(tree, () => false);
    expect(rows.map((row) => row.depth)).toEqual([0, 0, 0]);
  });

  it('shows nested rows with their depth when expanded', () => {
    const rows = flattenTree(tree, () => true);
    expect(rows).toHaveLength(8);
    expect(rows.filter((row) => row.depth === 1).map((row) => row.node.name)).toContain('main.ts');
  });
});

describe('orderedFiles and neighbours', () => {
  it('follows the order of the tree, which is what previous and next walk through', () => {
    const files = orderedFiles(changes).map((change) => change.path);
    expect(files).toEqual([
      '/docs/guide/intro.md',
      '/docs/guide/new-name.md',
      '/src/app/util/format.ts',
      '/src/app/main.ts',
      '/README.md',
    ]);
  });

  it('finds the neighbours of a file regardless of case, and none for unknown files', () => {
    const files = orderedFiles(changes);
    const around = neighbours(files, '/DOCS/guide/new-name.md');
    expect(around).toMatchObject({ index: 1, total: 5 });
    expect(around?.previous?.path).toBe('/docs/guide/intro.md');
    expect(around?.next?.path).toBe('/src/app/util/format.ts');
    expect(neighbours(files, '/missing.ts')).toBeUndefined();
    expect(neighbours(files, '/docs/guide/intro.md')?.previous).toBeUndefined();
    expect(neighbours(files, '/README.md')?.next).toBeUndefined();
  });
});

describe('filterFiles', () => {
  it('matches part of the path, the old name of a renamed file, and everything for an empty query', () => {
    expect(filterFiles(changes, 'MAIN').map((change) => change.path)).toEqual(['/src/app/main.ts']);
    expect(filterFiles(changes, 'old-name').map((change) => change.path)).toEqual([
      '/docs/guide/new-name.md',
    ]);
    expect(filterFiles(changes, '   ')).toHaveLength(changes.length);
    expect(filterFiles(changes, 'zzz')).toEqual([]);
  });
});

describe('counting and labels', () => {
  it('counts by change type, ignoring folders', () => {
    expect(countChanges(changes)).toEqual({
      added: 1,
      modified: 2,
      deleted: 1,
      renamed: 1,
      total: 5,
    });
  });

  it('describes change types in words', () => {
    expect(changePresentation('add').label).toBe('Added');
    expect(changePresentation('rename').label).toBe('Renamed');
  });

  it('splits a path into name and folder for display', () => {
    expect(fileLabel('/src/app/main.ts')).toEqual({ name: 'main.ts', dir: 'src/app' });
    expect(fileLabel('/README.md').name).toBe('README.md');
  });
});
