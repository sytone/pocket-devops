import { describe, expect, it } from 'vitest';
import { BUG_TYPE, TASK_TYPE, relation, state, summary, typeInfo } from '../testing';
import { catalogFor, createCatalog, guessCategory, toneForCategory } from './catalog';
import { hierarchyOf } from './hierarchy';
import { filterSprintItems, formatAmount, groupByState, summarizeSprint } from './sprint';

const catalog = createCatalog([BUG_TYPE, TASK_TYPE]);

describe('toneForCategory / guessCategory', () => {
  it('maps categories to tones', () => {
    expect(toneForCategory('InProgress')).toBe('info');
    expect(toneForCategory('Resolved')).toBe('warning');
    expect(toneForCategory('Completed')).toBe('success');
    expect(toneForCategory('Proposed')).toBe('neutral');
    expect(toneForCategory(undefined)).toBe('neutral');
  });

  it('guesses the category from common state names', () => {
    expect(guessCategory('Closed')).toBe('Completed');
    expect(guessCategory(' in progress ')).toBe('InProgress');
    expect(guessCategory('Removed')).toBe('Removed');
    expect(guessCategory('To Do')).toBe('Proposed');
    expect(guessCategory('Weird state')).toBeUndefined();
  });
});

describe('createCatalog', () => {
  it('looks types up case-insensitively and lists their states', () => {
    expect(catalog.type('bug')?.name).toBe('Bug');
    expect(catalog.statesOf('TASK').map((entry) => entry.name)).toEqual(['To Do', 'Doing', 'Done']);
    expect(catalog.statesOf('Unknown')).toEqual([]);
  });

  it('uses the type definition first and the name guess for unknown types', () => {
    expect(catalog.category('Bug', 'Resolved')).toBe('Resolved');
    expect(catalog.tone('Task', 'Doing')).toBe('info');
    expect(catalog.tone('Mystery', 'Closed')).toBe('success');
    expect(catalog.isDone('Task', 'Done')).toBe(true);
    expect(catalog.isDone('Task', 'Doing')).toBe(false);
  });

  it('ranks states in board order', () => {
    const order = ['Closed', 'New', 'Resolved', 'Active', 'Doing'].sort(
      (a, b) => catalog.stateRank(a) - catalog.stateRank(b),
    );
    expect(order).toEqual(['New', 'Active', 'Doing', 'Resolved', 'Closed']);
  });

  it('still works before the types have loaded', () => {
    const empty = catalogFor(undefined);
    expect(empty.tone('Bug', 'Active')).toBe('info');
    expect(empty.stateRank('New')).toBeLessThan(empty.stateRank('Closed'));
  });

  it('memoises a catalog per types array', () => {
    const types = [BUG_TYPE];
    expect(catalogFor(types)).toBe(catalogFor(types));
  });
});

describe('groupByState', () => {
  it('groups in board order, merging states that differ only by case', () => {
    const groups = groupByState(
      [
        summary({ id: 1, state: 'Closed' }),
        summary({ id: 2, state: 'new' }),
        summary({ id: 3, state: 'Active' }),
        summary({ id: 4, state: 'New' }),
      ],
      catalog,
    );
    expect(groups.map((group) => [group.state, group.items.map((item) => item.id)])).toEqual([
      ['new', [2, 4]],
      ['Active', [3]],
      ['Closed', [1]],
    ]);
    expect(groups[1]?.tone).toBe('info');
  });

  it('returns nothing for no items', () => {
    expect(groupByState([], catalog)).toEqual([]);
  });
});

describe('summarizeSprint', () => {
  it('counts progress, effort and remaining work, ignoring removed items', () => {
    const removedCatalog = createCatalog([
      typeInfo('Task', [
        state('To Do', 'Proposed'),
        state('Done', 'Completed'),
        state('Removed', 'Removed'),
      ]),
    ]);
    const result = summarizeSprint(
      [
        summary({ type: 'Task', state: 'Done', effort: 3, remainingWork: 0 }),
        summary({ type: 'Task', state: 'To Do', effort: 5, remainingWork: 4 }),
        summary({ type: 'Task', state: 'To Do', remainingWork: 2.5 }),
        summary({ type: 'Task', state: 'Removed', effort: 100, remainingWork: 100 }),
      ],
      removedCatalog,
    );
    expect(result).toEqual({
      total: 3,
      done: 1,
      percent: 33,
      remainingHours: 6.5,
      points: { done: 3, total: 8 },
    });
  });

  it('leaves effort and remaining work undefined when no item has them', () => {
    const result = summarizeSprint([summary({ state: 'Closed' })], catalog);
    expect(result).toMatchObject({
      total: 1,
      done: 1,
      percent: 100,
      remainingHours: undefined,
      points: undefined,
    });
    expect(summarizeSprint([], catalog)).toMatchObject({ total: 0, percent: 0 });
  });
});

describe('formatAmount', () => {
  it('drops trailing zeros', () => {
    expect(formatAmount(5)).toBe('5');
    expect(formatAmount(2.5)).toBe('2.5');
    expect(formatAmount(2.04)).toBe('2');
  });
});

describe('filterSprintItems', () => {
  const items = [
    summary({
      id: 1,
      type: 'Bug',
      assignedTo: { id: 'a', displayName: 'A', uniqueName: 'a@contoso.example' },
    }),
    summary({ id: 2, type: 'Task' }),
  ];

  it('filters by type and assignee, case-insensitively', () => {
    expect(filterSprintItems(items, { type: 'bug' }).map((item) => item.id)).toEqual([1]);
    expect(
      filterSprintItems(items, { assignee: 'A@CONTOSO.example' }).map((item) => item.id),
    ).toEqual([1]);
    expect(filterSprintItems(items, {}).map((item) => item.id)).toEqual([1, 2]);
  });
});

describe('hierarchyOf', () => {
  it('splits parent and children and counts unresolved children', () => {
    const parent = summary({ id: 1 });
    const child = summary({ id: 2 });
    expect(
      hierarchyOf([
        relation({ kind: 'parent', workItem: parent }),
        relation({ kind: 'child', workItem: child }),
        relation({ kind: 'child' }),
        relation({ kind: 'related', workItem: summary({ id: 9 }) }),
      ]),
    ).toEqual({ parent, children: [child], childCount: 2 });
  });
});
