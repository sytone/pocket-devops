import { describe, expect, it } from 'vitest';
import { buildQueuePayload, newRow, rowErrors, rowsFromRecord, type QueueDraft } from './queue';

const draft = (overrides: Partial<QueueDraft> = {}): QueueDraft => ({
  definitionId: 7,
  branch: 'main',
  parameters: [],
  variables: [],
  ...overrides,
});

describe('buildQueuePayload', () => {
  it('builds a minimal payload', () => {
    expect(buildQueuePayload(draft())).toEqual({
      ok: true,
      payload: { definitionId: 7, branch: 'main' },
    });
  });

  it('omits the branch when none is chosen', () => {
    expect(buildQueuePayload(draft({ branch: undefined }))).toEqual({
      ok: true,
      payload: { definitionId: 7 },
    });
    expect(buildQueuePayload(draft({ branch: '  ' }))).toEqual({
      ok: true,
      payload: { definitionId: 7 },
    });
  });

  it('keeps parameters and variables apart and trims names', () => {
    const result = buildQueuePayload(
      draft({
        parameters: [newRow(' env ', 'prod')],
        variables: [newRow('DEBUG', '1'), newRow('', '')],
      }),
    );
    expect(result).toEqual({
      ok: true,
      payload: {
        definitionId: 7,
        branch: 'main',
        templateParameters: { env: 'prod' },
        variables: { DEBUG: '1' },
      },
    });
  });

  it('allows an empty value', () => {
    const result = buildQueuePayload(draft({ variables: [newRow('FLAG', '')] }));
    expect(result).toMatchObject({ ok: true, payload: { variables: { FLAG: '' } } });
  });

  it('needs a pipeline', () => {
    expect(buildQueuePayload(draft({ definitionId: undefined }))).toEqual({
      ok: false,
      error: 'Choose a pipeline.',
    });
  });

  it('refuses rows with problems', () => {
    const result = buildQueuePayload(draft({ variables: [newRow('', 'orphan value')] }));
    expect(result.ok).toBe(false);
  });
});

describe('rowErrors', () => {
  it('ignores untouched rows', () => {
    expect(rowErrors([newRow(), newRow()]).size).toBe(0);
  });

  it('flags a value without a name', () => {
    const row = newRow('', 'x');
    expect(rowErrors([row]).get(row.id)).toBe('Add a name');
  });

  it('flags duplicate names ignoring case, on the later row', () => {
    const first = newRow('Env', '1');
    const second = newRow('env', '2');
    const errors = rowErrors([first, second]);
    expect(errors.has(first.id)).toBe(false);
    expect(errors.get(second.id)).toBe('Name is used twice');
  });

  it('enforces the schema limits', () => {
    const longName = newRow('k'.repeat(201), 'v');
    const longValue = newRow('k', 'v'.repeat(10_001));
    expect(rowErrors([longName]).get(longName.id)).toMatch(/200/);
    expect(rowErrors([longValue]).get(longValue.id)).toMatch(/10,000/);
  });
});

describe('rowsFromRecord', () => {
  it('turns a record into rows for prefilling', () => {
    const rows = rowsFromRecord({ a: '1', b: '2' });
    expect(rows.map((r) => [r.key, r.value])).toEqual([
      ['a', '1'],
      ['b', '2'],
    ]);
    expect(new Set(rows.map((r) => r.id)).size).toBe(2);
    expect(rowsFromRecord(undefined)).toEqual([]);
  });
});
