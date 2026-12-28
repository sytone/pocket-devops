import { describe, expect, it } from 'vitest';
import { toCreateOperations, toPatchOperations } from './work-item-patch';

describe('toPatchOperations', () => {
  it('emits one add operation per supplied field and nothing else', () => {
    expect(toPatchOperations({ title: 'New title', priority: 2 })).toEqual([
      { op: 'add', path: '/fields/System.Title', value: 'New title' },
      { op: 'add', path: '/fields/Microsoft.VSTS.Common.Priority', value: 2 },
    ]);
    expect(toPatchOperations({})).toEqual([]);
  });

  it('clears the assignee with an empty string', () => {
    expect(toPatchOperations({ assignedTo: null })).toEqual([
      { op: 'add', path: '/fields/System.AssignedTo', value: '' },
    ]);
  });

  it('joins tags the way Azure DevOps stores them', () => {
    expect(toPatchOperations({ tags: ['a', 'b'] })[0]?.value).toBe('a; b');
    expect(toPatchOperations({ tags: [] })[0]?.value).toBe('');
  });

  it('writes effort to the field the work item type actually uses', () => {
    expect(toPatchOperations({ effort: 5 })[0]?.path).toBe(
      '/fields/Microsoft.VSTS.Scheduling.StoryPoints',
    );
    expect(
      toPatchOperations({ effort: 5 }, { effortField: 'Microsoft.VSTS.Scheduling.Effort' })[0]
        ?.path,
    ).toBe('/fields/Microsoft.VSTS.Scheduling.Effort');
  });

  it('keeps zero values (clearing remaining work is meaningful)', () => {
    expect(toPatchOperations({ remainingWork: 0 })).toEqual([
      { op: 'add', path: '/fields/Microsoft.VSTS.Scheduling.RemainingWork', value: 0 },
    ]);
  });
});

describe('toCreateOperations', () => {
  it('always sets the title and skips empty optionals', () => {
    expect(toCreateOperations({ title: 'T', description: '', tags: [] })).toEqual([
      { op: 'add', path: '/fields/System.Title', value: 'T' },
    ]);
  });

  it('links the parent with the reverse hierarchy relation', () => {
    const ops = toCreateOperations(
      { title: 'T', priority: 1 },
      { parentUrl: 'https://dev.azure.com/contoso/_apis/wit/workItems/5' },
    );
    expect(ops.at(-1)).toEqual({
      op: 'add',
      path: '/relations/-',
      value: {
        rel: 'System.LinkTypes.Hierarchy-Reverse',
        url: 'https://dev.azure.com/contoso/_apis/wit/workItems/5',
      },
    });
    expect(ops).toContainEqual({
      op: 'add',
      path: '/fields/Microsoft.VSTS.Common.Priority',
      value: 1,
    });
  });
});
