import { describe, expect, it } from 'vitest';
import type { FileChange } from '@pocket/shared';
import {
  changeLabel,
  changeTone,
  countByType,
  fileChangesOnly,
  filterChanges,
  splitDisplayPath,
  summarizeChanges,
} from './changes';

const change = (
  path: string,
  changeType: FileChange['changeType'] = 'edit',
  extra: Partial<FileChange> = {},
): FileChange => ({
  path,
  changeType,
  isFolder: false,
  ...extra,
});

describe('splitDisplayPath', () => {
  it('separates folder and name', () => {
    expect(splitDisplayPath('/src/app/main.ts')).toEqual({ dir: 'src/app/', name: 'main.ts' });
    expect(splitDisplayPath('/README.md')).toEqual({ dir: '', name: 'README.md' });
  });
});

describe('labels', () => {
  it('describes each change type with a tone', () => {
    expect(changeLabel('add')).toBe('Added');
    expect(changeLabel('edit')).toBe('Modified');
    expect(changeTone('delete')).toBe('danger');
    expect(changeTone('add')).toBe('success');
  });
});

describe('collections', () => {
  const changes = [
    change('/src/a.ts', 'add'),
    change('/src/b.ts'),
    change('/src', 'edit', { isFolder: true }),
    change('/docs/new-name.md', 'rename', { originalPath: '/docs/Old.md' }),
  ];

  it('drops folder entries', () => {
    expect(fileChangesOnly(changes)).toHaveLength(3);
  });

  it('filters on the path or the original path of a rename', () => {
    expect(filterChanges(changes, 'B.TS').map((c) => c.path)).toEqual(['/src/b.ts']);
    expect(filterChanges(changes, 'old.md').map((c) => c.path)).toEqual(['/docs/new-name.md']);
    expect(filterChanges(changes, '')).toHaveLength(4);
  });

  it('counts and summarises in a stable order', () => {
    expect(countByType(fileChangesOnly(changes))).toEqual({ add: 1, edit: 1, rename: 1 });
    expect(summarizeChanges(fileChangesOnly(changes))).toBe('1 added · 1 modified · 1 renamed');
    expect(summarizeChanges([])).toBe('');
  });
});
