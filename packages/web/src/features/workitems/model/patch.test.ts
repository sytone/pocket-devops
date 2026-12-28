import { describe, expect, it } from 'vitest';
import { detail, person } from '../testing';
import { applyUpdate, buildUpdate, cleanTags, sameTags } from './patch';

describe('cleanTags', () => {
  it('trims, drops blanks and removes case-insensitive duplicates keeping the first spelling', () => {
    expect(cleanTags([' Alpha ', 'alpha', '', '  ', 'Beta', 'BETA'])).toEqual(['Alpha', 'Beta']);
  });
});

describe('sameTags', () => {
  it('ignores order and case', () => {
    expect(sameTags(['b', 'A'], ['a', 'B'])).toBe(true);
  });

  it('detects a different set', () => {
    expect(sameTags(['a'], ['a', 'b'])).toBe(false);
    expect(sameTags(['a', 'c'], ['a', 'b'])).toBe(false);
  });
});

describe('buildUpdate', () => {
  const item = detail({
    title: 'Original',
    state: 'Active',
    priority: 2,
    tags: ['one', 'two'],
    assignedTo: person('Ada', 'ada@contoso.com'),
    description: '<p>Hi</p>',
    areaPath: 'FabrikamWeb\\Team A',
    iterationPath: 'FabrikamWeb\\FY27',
    effort: 5,
  });

  it('returns undefined when nothing changed', () => {
    expect(
      buildUpdate(item, {
        title: ' Original ',
        state: 'Active',
        priority: 2,
        tags: ['TWO', 'one'],
        assignedTo: 'ADA@contoso.com',
        description: '<p>Hi</p>',
        areaPath: 'fabrikamweb\\team a',
        effort: 5,
      }),
    ).toBeUndefined();
  });

  it('includes only the fields that changed, with trimmed values', () => {
    expect(buildUpdate(item, { title: '  New title ', state: 'Active', priority: 1 })).toEqual({
      title: 'New title',
      priority: 1,
    });
  });

  it('unassigns with null and assigns by unique name', () => {
    expect(buildUpdate(item, { assignedTo: null })).toEqual({ assignedTo: null });
    expect(buildUpdate(item, { assignedTo: ' bob@contoso.com ' })).toEqual({
      assignedTo: 'bob@contoso.com',
    });
    expect(buildUpdate(detail({ assignedTo: undefined }), { assignedTo: null })).toBeUndefined();
    expect(
      buildUpdate(detail({ assignedTo: undefined }), { assignedTo: 'bob@contoso.com' }),
    ).toEqual({ assignedTo: 'bob@contoso.com' });
  });

  it('sends cleaned tags only when the set changed', () => {
    expect(buildUpdate(item, { tags: ['one', ' two ', 'three', 'THREE'] })).toEqual({
      tags: ['one', 'two', 'three'],
    });
    expect(buildUpdate(item, { tags: [] })).toEqual({ tags: [] });
  });

  it('treats an unset rich text field as empty', () => {
    const bare = detail({ description: undefined });
    expect(buildUpdate(bare, { description: '' })).toBeUndefined();
    expect(buildUpdate(bare, { description: '<p>x</p>' })).toEqual({ description: '<p>x</p>' });
  });

  it('handles classification paths, effort and severity', () => {
    expect(
      buildUpdate(item, {
        iterationPath: 'FabrikamWeb\\FY27\\Sprint 1',
        effort: 8,
        severity: '2 - High',
      }),
    ).toEqual({
      iterationPath: 'FabrikamWeb\\FY27\\Sprint 1',
      effort: 8,
      severity: '2 - High',
    });
  });
});

describe('applyUpdate', () => {
  const item = detail({ assignedTo: person('Ada', 'ada@contoso.com'), title: 'Old' });

  it('applies scalar changes without touching the original', () => {
    const next = applyUpdate(item, { title: 'New', priority: 1 });
    expect(next).toMatchObject({ title: 'New', priority: 1 });
    expect(item.title).toBe('Old');
  });

  it('removes the assignee when unassigned', () => {
    expect(applyUpdate(item, { assignedTo: null }).assignedTo).toBeUndefined();
  });

  it('uses the supplied identity, the existing one, or builds one from the unique name', () => {
    const bob = person('Bob', 'bob@contoso.com');
    expect(applyUpdate(item, { assignedTo: 'bob@contoso.com' }, bob).assignedTo).toBe(bob);
    expect(applyUpdate(item, { assignedTo: 'ADA@contoso.com' }).assignedTo).toBe(item.assignedTo);
    expect(applyUpdate(item, { assignedTo: 'cy@contoso.com' }).assignedTo).toEqual({
      id: 'cy@contoso.com',
      displayName: 'cy@contoso.com',
      uniqueName: 'cy@contoso.com',
    });
  });
});
