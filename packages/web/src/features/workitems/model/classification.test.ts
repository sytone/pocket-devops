import type { ClassificationNode } from '@pocket/shared';
import { describe, expect, it } from 'vitest';
import { allPaths, ancestorPaths, flattenTree, leafName, shortPath } from './classification';

const node = (
  id: number,
  name: string,
  path: string,
  children: ClassificationNode[] = [],
): ClassificationNode => ({ id, name, path, children });

const root = node(1, 'FabrikamWeb', 'FabrikamWeb', [
  node(2, 'FY27', 'FabrikamWeb\\FY27', [
    node(3, 'Sprint 1', 'FabrikamWeb\\FY27\\Sprint 1'),
    node(4, 'Sprint 2', 'FabrikamWeb\\FY27\\Sprint 2'),
  ]),
  node(5, 'Backlog', 'FabrikamWeb\\Backlog'),
]);

describe('path helpers', () => {
  it('shortens paths and finds leaves', () => {
    expect(shortPath('FabrikamWeb\\FY27\\Sprint 1')).toBe('FY27\\Sprint 1');
    expect(shortPath('FabrikamWeb')).toBe('FabrikamWeb');
    expect(leafName('A\\B\\C')).toBe('C');
  });

  it('lists ancestors without the path itself', () => {
    expect(ancestorPaths('A\\B\\C')).toEqual(['A', 'A\\B']);
    expect(ancestorPaths('A')).toEqual([]);
  });

  it('collects every path in the tree', () => {
    expect(allPaths(root)).toHaveLength(5);
    expect(allPaths(undefined)).toEqual([]);
  });
});

describe('flattenTree', () => {
  it('shows only the root when nothing is expanded', () => {
    const rows = flattenTree(root, new Set());
    expect(rows.map((row) => row.node.name)).toEqual(['FabrikamWeb']);
    expect(rows[0]).toMatchObject({ depth: 0, expandable: true, expanded: false });
  });

  it('shows children of expanded folders with their depth', () => {
    const rows = flattenTree(root, new Set(['FabrikamWeb', 'FabrikamWeb\\FY27']));
    expect(rows.map((row) => [row.node.name, row.depth])).toEqual([
      ['FabrikamWeb', 0],
      ['FY27', 1],
      ['Sprint 1', 2],
      ['Sprint 2', 2],
      ['Backlog', 1],
    ]);
    expect(rows[2]).toMatchObject({ expandable: false, expanded: false });
  });

  it('filters to a flat list with locations, ignoring the expanded set', () => {
    const rows = flattenTree(root, new Set(), ' sprint ');
    expect(rows.map((row) => [row.node.name, row.depth, row.location])).toEqual([
      ['Sprint 1', 0, 'FY27\\Sprint 1'],
      ['Sprint 2', 0, 'FY27\\Sprint 2'],
    ]);
  });

  it('returns nothing without a tree', () => {
    expect(flattenTree(undefined, new Set())).toEqual([]);
  });
});
