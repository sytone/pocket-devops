import type { WorkItemUpdate } from '@pocket/shared';
import { describe, expect, it } from 'vitest';
import { person } from '../testing';
import { buildHistory, describeChange, isNoiseField, previewValue } from './history';

const update = (overrides: Partial<WorkItemUpdate> = {}): WorkItemUpdate => ({
  rev: 2,
  revisedBy: person(),
  revisedDate: '2026-02-01T09:00:00Z',
  changes: [],
  relationsAdded: [],
  relationsRemoved: [],
  ...overrides,
});

describe('previewValue', () => {
  it('returns undefined for missing or blank values', () => {
    expect(previewValue(undefined)).toBeUndefined();
    expect(previewValue('   ')).toBeUndefined();
    expect(previewValue('<p> </p>')).toBeUndefined();
  });

  it('renders html as single-line text', () => {
    expect(previewValue('<p>Hello</p><p>big   world</p>')).toBe('Hello big world');
  });

  it('truncates long values with an ellipsis', () => {
    const result = previewValue('x'.repeat(50), 10);
    expect(result).toBe(`${'x'.repeat(9)}…`);
  });
});

describe('isNoiseField', () => {
  it('flags system bookkeeping and area/iteration levels', () => {
    expect(isNoiseField('System.Rev')).toBe(true);
    expect(isNoiseField('System.AreaLevel2')).toBe(true);
    expect(isNoiseField('System.IterationLevel1')).toBe(true);
    expect(isNoiseField('System.Title')).toBe(false);
  });
});

describe('buildHistory', () => {
  it('drops noise, shortens values and puts the state change first', () => {
    const [entry] = buildHistory([
      update({
        changes: [
          { field: 'System.Title', label: 'Title', oldValue: 'Old', newValue: 'New' },
          { field: 'System.Rev', label: 'Rev', oldValue: '1', newValue: '2' },
          { field: 'System.State', label: 'State', oldValue: 'New', newValue: 'Active' },
        ],
      }),
    ]);
    expect(entry?.kind).toBe('updated');
    expect(entry?.changes.map((change) => change.field)).toEqual(['System.State', 'System.Title']);
    expect(entry?.changes[1]).toMatchObject({ kind: 'changed', from: 'Old', to: 'New' });
  });

  it('classifies added and cleared values', () => {
    const [entry] = buildHistory([
      update({
        changes: [
          { field: 'System.AssignedTo', label: 'Assigned to', newValue: 'Ada' },
          { field: 'Microsoft.VSTS.Common.Priority', label: 'Priority', oldValue: '2' },
        ],
      }),
    ]);
    expect(entry?.changes).toEqual([
      expect.objectContaining({ label: 'Assigned to', kind: 'added', to: 'Ada' }),
      expect.objectContaining({ label: 'Priority', kind: 'cleared', from: '2' }),
    ]);
  });

  it('recognises the creation entry and reports the type it was created as', () => {
    const [entry] = buildHistory([
      update({
        rev: 1,
        changes: [
          { field: 'System.Id', label: 'ID', newValue: '5' },
          { field: 'System.WorkItemType', label: 'Work item type', newValue: 'Bug' },
          { field: 'System.Title', label: 'Title', newValue: 'Crash' },
        ],
      }),
    ]);
    expect(entry).toMatchObject({ kind: 'created', createdAs: 'Bug' });
    expect(entry?.changes.map((change) => change.field)).toEqual(['System.Title']);
  });

  it('skips revisions with nothing to show but keeps link-only revisions', () => {
    const entries = buildHistory([
      update({
        rev: 4,
        changes: [
          { field: 'System.ChangedDate', label: 'Changed date', oldValue: 'a', newValue: 'b' },
        ],
      }),
      update({ rev: 3, relationsAdded: ['Related: #7'] }),
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ rev: 3, kind: 'links', linksAdded: ['Related: #7'] });
  });

  it('drops no-op changes where the previewed values are equal', () => {
    const entries = buildHistory([
      update({
        changes: [
          {
            field: 'System.Description',
            label: 'Description',
            oldValue: '<p>Same</p>',
            newValue: 'Same',
          },
        ],
      }),
    ]);
    expect(entries).toEqual([]);
  });

  it('replaces the far-future placeholder date of the newest revision with the fallback', () => {
    const entries = buildHistory(
      [
        update({
          rev: 3,
          revisedDate: '9999-01-01T00:00:00Z',
          changes: [{ field: 'System.Title', label: 'Title', newValue: 'A' }],
        }),
        update({
          rev: 2,
          revisedDate: '9999-01-01T00:00:00Z',
          changes: [{ field: 'System.Title', label: 'Title', newValue: 'B' }],
        }),
        update({
          rev: 1,
          revisedDate: '2026-01-01T00:00:00Z',
          changes: [{ field: 'System.Title', label: 'Title', newValue: 'C' }],
        }),
      ],
      '2026-03-01T00:00:00Z',
    );
    expect(entries.map((entry) => entry.date)).toEqual([
      '2026-03-01T00:00:00Z',
      undefined,
      '2026-01-01T00:00:00Z',
    ]);
  });
});

describe('describeChange', () => {
  it('reads naturally for each kind', () => {
    expect(
      describeChange({ field: 'f', label: 'State', kind: 'changed', from: 'New', to: 'Active' }),
    ).toBe('State changed from New to Active');
    expect(describeChange({ field: 'f', label: 'Tags', kind: 'added', to: 'a' })).toBe(
      'Tags set to a',
    );
    expect(describeChange({ field: 'f', label: 'Tags', kind: 'cleared', from: 'a' })).toBe(
      'Tags cleared (was a)',
    );
  });
});
