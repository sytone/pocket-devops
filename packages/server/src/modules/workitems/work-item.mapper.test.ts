import { describe, expect, it } from 'vitest';
import { mapSummary } from './work-item.mapper';

describe('mapSummary', () => {
  it('reads the common fields and prefers the first effort field present', () => {
    const summary = mapSummary({
      id: 12,
      fields: {
        'System.Title': 'Fix meter',
        'System.WorkItemType': 'Bug',
        'System.State': 'Active',
        'System.Tags': 'a; b',
        'Microsoft.VSTS.Common.Priority': 2,
        'Microsoft.VSTS.Scheduling.Effort': 8,
        'System.AssignedTo': { id: 'u', displayName: 'Ada', uniqueName: 'ada@contoso.example' },
      },
    } as never);
    expect(summary).toMatchObject({
      id: 12,
      title: 'Fix meter',
      type: 'Bug',
      state: 'Active',
      tags: ['a', 'b'],
      priority: 2,
      effort: 8,
    });
    expect(summary.assignedTo?.displayName).toBe('Ada');
  });

  it('survives a work item with almost no fields', () => {
    expect(mapSummary({ id: 5, fields: {} } as never)).toMatchObject({
      id: 5,
      title: '(untitled #5)',
      type: 'Work item',
      state: '',
      tags: [],
    });
  });
});
