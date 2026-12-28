import { describe, expect, it } from 'vitest';
import { mapUpdate } from './history';

describe('mapUpdate', () => {
  it('drops shared bookkeeping fields but keeps System.Id, which marks the creation revision', () => {
    const update = mapUpdate({
      id: 1,
      rev: 1,
      revisedDate: '2026-01-01T00:00:00Z',
      fields: {
        'System.Id': { newValue: 7 },
        'System.Rev': { newValue: 1 },
        'System.ChangedDate': { newValue: '2026-01-01T00:00:00Z' },
        'Microsoft.VSTS.Common.StateChangeDate': { newValue: '2026-01-01T00:00:00Z' },
        'WEF_123_Kanban.Column': { newValue: 'Doing' },
        'System.BoardColumn': { newValue: 'Doing' },
        'System.Title': { newValue: 'Checkout' },
      },
    } as Parameters<typeof mapUpdate>[0]);
    expect(update.changes.map((change) => change.field)).toEqual(['System.Id', 'System.Title']);
  });
});
