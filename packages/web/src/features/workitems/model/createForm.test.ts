import type { TeamIteration, WorkItemTypeInfo } from '@pocket/shared';
import { describe, expect, it } from 'vitest';
import { BUG_TYPE, TASK_TYPE, person, typeInfo } from '../testing';
import {
  buildCreateInput,
  currentIterationPath,
  isDraftValid,
  parseParentId,
  pickDefaultType,
  validateDraft,
  type CreateDraft,
} from './createForm';

const draft = (overrides: Partial<CreateDraft> = {}): CreateDraft => ({
  type: 'Task',
  title: 'Write tests',
  description: '',
  tags: [],
  ...overrides,
});

describe('pickDefaultType', () => {
  const story = typeInfo('User Story', []);

  it('prefers the requested type, case-insensitively', () => {
    expect(pickDefaultType([BUG_TYPE, TASK_TYPE], 'bug')).toBe('Bug');
  });

  it('falls back to Task, then to the first enabled type', () => {
    expect(pickDefaultType([BUG_TYPE, TASK_TYPE], 'nope')).toBe('Task');
    expect(pickDefaultType([BUG_TYPE, TASK_TYPE], null)).toBe('Task');
    expect(pickDefaultType([BUG_TYPE, story], undefined)).toBe('Bug');
  });

  it('never picks a disabled type', () => {
    const disabled: WorkItemTypeInfo = { ...TASK_TYPE, isDisabled: true };
    expect(pickDefaultType([disabled, story], 'Task')).toBe('User Story');
    expect(pickDefaultType([], undefined)).toBeUndefined();
  });
});

describe('currentIterationPath', () => {
  const iteration = (path: string, timeFrame: TeamIteration['timeFrame']): TeamIteration => ({
    id: path,
    name: path,
    path,
    timeFrame,
  });

  it('returns the path of the current iteration', () => {
    expect(
      currentIterationPath([
        iteration('A', 'past'),
        iteration('B', 'current'),
        iteration('C', 'future'),
      ]),
    ).toBe('B');
    expect(currentIterationPath([iteration('A', 'past')])).toBeUndefined();
    expect(currentIterationPath(undefined)).toBeUndefined();
  });
});

describe('validateDraft', () => {
  it('requires a type and a title', () => {
    expect(validateDraft({ type: '', title: ' ' })).toEqual({
      type: 'Choose a type.',
      title: 'Enter a title.',
    });
    expect(isDraftValid({ type: 'Bug', title: 'x' })).toBe(true);
    expect(isDraftValid({ type: 'Bug', title: ' ' })).toBe(false);
  });
});

describe('buildCreateInput', () => {
  const me = person('Me', 'me@contoso.com');

  it('sends only the required fields plus defaults when nothing else was chosen', () => {
    expect(
      buildCreateInput(draft({ title: '  Write tests ' }), {
        me,
        iterationPath: 'FabrikamWeb\\FY27',
      }),
    ).toEqual({
      type: 'Task',
      title: 'Write tests',
      assignedTo: 'me@contoso.com',
      iterationPath: 'FabrikamWeb\\FY27',
    });
    expect(buildCreateInput(draft())).toEqual({ type: 'Task', title: 'Write tests' });
  });

  it('honours an explicit assignee, an explicit "unassigned" and an explicit iteration', () => {
    const bob = person('Bob', 'bob@contoso.com');
    expect(buildCreateInput(draft({ assignee: bob }), { me })).toMatchObject({
      assignedTo: 'bob@contoso.com',
    });
    expect(buildCreateInput(draft({ assignee: null }), { me })).not.toHaveProperty('assignedTo');
    expect(
      buildCreateInput(draft({ iterationPath: 'FabrikamWeb\\FY27\\S2' }), {
        iterationPath: 'FabrikamWeb\\FY27',
      }),
    ).toMatchObject({ iterationPath: 'FabrikamWeb\\FY27\\S2' });
  });

  it('converts the description to html and cleans the tags', () => {
    const input = buildCreateInput(
      draft({ description: 'Line 1\nLine 2', tags: [' a ', 'A', 'b'] }),
    );
    expect(input.description).toBe('<div>Line 1<br>Line 2</div>');
    expect(input.tags).toEqual(['a', 'b']);
  });

  it('includes priority 0-free values, area and parent only when chosen', () => {
    expect(
      buildCreateInput(draft({ priority: 2, areaPath: 'FabrikamWeb\\Team', parentId: 7 })),
    ).toMatchObject({ priority: 2, areaPath: 'FabrikamWeb\\Team', parentId: 7 });
    expect(buildCreateInput(draft())).not.toHaveProperty('parentId');
  });
});

describe('parseParentId', () => {
  it('accepts positive whole numbers only', () => {
    expect(parseParentId('42')).toBe(42);
    expect(parseParentId('0')).toBeUndefined();
    expect(parseParentId('-3')).toBeUndefined();
    expect(parseParentId('4x')).toBeUndefined();
    expect(parseParentId(null)).toBeUndefined();
  });
});
