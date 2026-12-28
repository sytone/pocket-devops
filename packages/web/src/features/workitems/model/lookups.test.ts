import type { BacklogLevel, QueryTreeNode, TeamIteration, WorkItemRelation } from '@pocket/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { person, relation } from '../testing';
import { toAttachmentFiles, isImageName } from './attachments';
import { defaultLevel } from './backlog';
import { errorText } from './errors';
import { defaultIteration, iterationRange, sortIterations, timeFrameLabel } from './iterations';
import { buildPeople, filterPeople, typedAssignee } from './people';
import { filterQueryNodes, queryKindLabel } from './queries';
import { DEFAULT_TAB, parseTab, parseWorkItemId } from './tabs';
import { readRememberedTeam, rememberTeam, resolveTeamId } from './teamStorage';

describe('attachments', () => {
  it('recognises images by extension', () => {
    expect(isImageName('Screen.PNG')).toBe(true);
    expect(isImageName('notes.txt')).toBe(false);
    expect(isImageName('noextension')).toBe(false);
    expect(isImageName(undefined)).toBe(false);
  });

  it('describes only attachment relations', () => {
    const relations: WorkItemRelation[] = [
      relation({
        kind: 'attachment',
        url: '/api/media?a',
        name: 'shot.png',
        sizeBytes: 10,
        comment: ' hi ',
      }),
      relation({ kind: 'related' }),
      relation({ kind: 'attachment', url: '/api/media?b' }),
    ];
    expect(toAttachmentFiles(relations)).toEqual([
      {
        key: '/api/media?a:0',
        name: 'shot.png',
        url: '/api/media?a',
        sizeBytes: 10,
        image: true,
        comment: 'hi',
      },
      {
        key: '/api/media?b:1',
        name: 'attachment',
        url: '/api/media?b',
        sizeBytes: undefined,
        image: false,
        comment: undefined,
      },
    ]);
  });
});

describe('defaultLevel', () => {
  const level = (name: string, rank: number, isHidden = false): BacklogLevel => ({
    id: name,
    name,
    rank,
    isHidden,
    workItemTypes: [],
  });

  it('prefers the requirement level among visible levels', () => {
    expect(
      defaultLevel([
        level('Epics', 1),
        level('Features', 2),
        level('Backlog items', 3),
        level('Tasks', 4),
      ])?.name,
    ).toBe('Backlog items');
  });

  it('falls back to the first visible level, then to the first level', () => {
    expect(defaultLevel([level('Hidden stories', 1, true), level('Epics', 2)])?.name).toBe('Epics');
    expect(defaultLevel([level('Only', 1, true)])?.name).toBe('Only');
    expect(defaultLevel([])).toBeUndefined();
  });
});

describe('errorText', () => {
  it('joins the message and hint, and falls back for anything else', () => {
    expect(errorText({ message: 'Nope', hint: 'Try again.' })).toBe('Nope Try again.');
    expect(errorText({ message: 'Nope' })).toBe('Nope');
    expect(errorText({ message: '' }, 'Custom')).toBe('Custom');
    expect(errorText('boom')).toBe('Something went wrong.');
    expect(errorText(null, 'Custom')).toBe('Custom');
  });
});

describe('iterations', () => {
  const it_ = (
    name: string,
    timeFrame: TeamIteration['timeFrame'],
    startDate?: string,
    finishDate?: string,
  ): TeamIteration => ({
    id: name,
    name,
    path: `P\\${name}`,
    timeFrame,
    startDate,
    finishDate,
  });
  const list = [
    it_('Past 1', 'past', '2025-01-01'),
    it_('Past 2', 'past', '2025-02-01'),
    it_('Future 2', 'future', '2027-02-01'),
    it_('Future 1', 'future', '2027-01-01'),
    it_('Now', 'current', '2026-01-01'),
  ];

  it('sorts current, then upcoming soonest first, then past most recent first', () => {
    expect(sortIterations(list).map((entry) => entry.name)).toEqual([
      'Now',
      'Future 1',
      'Future 2',
      'Past 2',
      'Past 1',
    ]);
  });

  it('opens on the current iteration, else the next one', () => {
    expect(defaultIteration(list)?.name).toBe('Now');
    expect(defaultIteration(list.filter((entry) => entry.timeFrame !== 'current'))?.name).toBe(
      'Future 1',
    );
    expect(defaultIteration([])).toBeUndefined();
  });

  it('labels time frames and formats ranges', () => {
    expect(timeFrameLabel(it_('x', 'future'))).toBe('Upcoming');
    expect(iterationRange({})).toBeUndefined();
    expect(iterationRange({ startDate: 'bad', finishDate: 'worse' })).toBeUndefined();
    const range = iterationRange(
      { startDate: '2026-01-05T00:00:00Z', finishDate: '2026-01-18T00:00:00Z' },
      new Date('2026-06-01'),
    );
    expect(range).toMatch(/Jan/);
    expect(range).not.toMatch(/2026/);
    expect(
      iterationRange(
        { startDate: '2025-01-05T00:00:00Z', finishDate: '2025-01-18T00:00:00Z' },
        new Date('2026-06-01'),
      ),
    ).toMatch(/2025/);
  });
});

describe('people', () => {
  const me = person('Me', 'me@contoso.example');
  const ann = person('Ann', 'ann@contoso.example');
  const zed = person('Zed', 'ZED@contoso.example');

  it('puts me first, then the current assignee, then the team by name without duplicates', () => {
    expect(
      buildPeople(me, [zed, ann, me], person('Gone', 'gone@contoso.example')).map(
        (entry) => entry.displayName,
      ),
    ).toEqual(['Me', 'Gone', 'Ann', 'Zed']);
    expect(buildPeople(undefined, [], undefined)).toEqual([]);
  });

  it('filters by name or email', () => {
    const people = [me, ann, zed];
    expect(filterPeople(people, '').length).toBe(3);
    expect(filterPeople(people, 'ZED').map((entry) => entry.displayName)).toEqual(['Zed']);
    expect(filterPeople(people, 'contoso.example').length).toBe(3);
  });

  it('offers a typed email only when it is valid and new', () => {
    const people = [me, zed];
    expect(typedAssignee(people, 'new@contoso.example')).toBe('new@contoso.example');
    expect(typedAssignee(people, 'zed@CONTOSO.example')).toBeUndefined();
    expect(typedAssignee(people, 'ann')).toBeUndefined();
  });
});

describe('queries', () => {
  const node = (name: string, isFolder = false): QueryTreeNode => ({
    id: name,
    name,
    path: name,
    isFolder,
    isPublic: true,
    hasChildren: isFolder,
  });

  it('filters by name and keeps open folders', () => {
    const nodes = [node('Active bugs'), node('Shared', true), node('Backlog')];
    expect(filterQueryNodes(nodes, '').length).toBe(3);
    expect(filterQueryNodes(nodes, 'BUG').map((entry) => entry.name)).toEqual(['Active bugs']);
    expect(
      filterQueryNodes(nodes, 'bug', (entry) => entry.name === 'Shared').map((entry) => entry.name),
    ).toEqual(['Active bugs', 'Shared']);
  });

  it('labels query kinds', () => {
    expect(queryKindLabel('flat')).toBe('List');
    expect(queryKindLabel('oneHop')).toBe('Direct links');
    expect(queryKindLabel(undefined)).toBeUndefined();
  });
});

describe('tabs', () => {
  it('parses the tab and the id from the url', () => {
    expect(parseTab('history')).toBe('history');
    expect(parseTab('nope')).toBe(DEFAULT_TAB);
    expect(parseTab(null)).toBe(DEFAULT_TAB);
    expect(parseWorkItemId('123')).toBe(123);
    expect(parseWorkItemId('0')).toBeUndefined();
    expect(parseWorkItemId('12ab')).toBeUndefined();
    expect(parseWorkItemId('new')).toBeUndefined();
    expect(parseWorkItemId(undefined)).toBeUndefined();
  });
});

describe('team storage', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  const scope = { organization: 'contoso', project: 'Web' };

  it('remembers the chosen team per organization and project', () => {
    expect(readRememberedTeam(scope)).toBeUndefined();
    rememberTeam(scope, 'team-1');
    expect(readRememberedTeam(scope)).toBe('team-1');
    expect(readRememberedTeam({ ...scope, project: 'Mobile' })).toBeUndefined();
    expect(readRememberedTeam({ ...scope, organization: 'fabrikam' })).toBeUndefined();
  });

  it('survives storage that throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() => rememberTeam(scope, 'x')).not.toThrow();
    expect(readRememberedTeam(scope)).toBeUndefined();
  });

  it('resolves the team: url, remembered, default, first, only existing ids', () => {
    const teams = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(resolveTeamId(teams, { fromUrl: 'c', remembered: 'b', defaultId: 'a' })).toBe('c');
    expect(resolveTeamId(teams, { fromUrl: 'zzz', remembered: 'b', defaultId: 'a' })).toBe('b');
    expect(resolveTeamId(teams, { remembered: 'gone', defaultId: 'c' })).toBe('c');
    expect(resolveTeamId(teams, { remembered: 'gone', defaultId: 'gone' })).toBe('a');
    expect(resolveTeamId([], {})).toBeUndefined();
  });
});
