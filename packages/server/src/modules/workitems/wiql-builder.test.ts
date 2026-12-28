import type { WorkItemListParams } from '@pocket/shared';
import { describe, expect, it } from 'vitest';
import { buildWorkItemWiql, wiqlString } from './wiql-builder';

const base: WorkItemListParams = {
  scope: 'all',
  stateFilter: 'all',
  sort: 'changed',
  limit: 30,
  offset: 0,
} as WorkItemListParams;

const build = (params: Partial<WorkItemListParams>, closedStates: string[] = ['Closed', 'Done']) =>
  buildWorkItemWiql({ ...base, ...params }, { closedStates });

describe('wiqlString', () => {
  it('doubles single quotes so values cannot break out of the literal', () => {
    expect(wiqlString("O'Brien")).toBe("'O''Brien'");
    expect(wiqlString("x' OR 1=1 --")).toBe("'x'' OR 1=1 --'");
  });
});

describe('buildWorkItemWiql', () => {
  it('always scopes to the project and sorts', () => {
    expect(build({})).toBe(
      'SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project ORDER BY [System.ChangedDate] DESC',
    );
  });

  it.each([
    ['assignedToMe', '[System.AssignedTo] = @Me'],
    ['createdByMe', '[System.CreatedBy] = @Me'],
    ['following', '[System.Id] IN (@Follows)'],
    ['mentioned', '[System.Id] IN (@RecentMentions)'],
    ['recent', '[System.Id] IN (@MyRecentActivity)'],
  ] as const)('maps the %s scope', (scope, clause) => {
    expect(build({ scope })).toContain(clause);
  });

  it('filters open and closed using the process template states', () => {
    expect(build({ stateFilter: 'open' })).toContain("[System.State] NOT IN ('Closed', 'Done')");
    expect(build({ stateFilter: 'closed' })).toContain("[System.State] IN ('Closed', 'Done')");
  });

  it('falls back to common closed states when the template exposes none', () => {
    expect(build({ stateFilter: 'open' }, [])).toContain("'Removed'");
  });

  it('prefers explicit states over the open/closed shortcut', () => {
    const wiql = build({ stateFilter: 'open', states: ['Active', 'New'] });
    expect(wiql).toContain("[System.State] IN ('Active', 'New')");
    expect(wiql).not.toContain('NOT IN');
  });

  it('treats a numeric query as an id or title match, and text as a title match', () => {
    expect(build({ q: '1234' })).toContain(
      "([System.Id] = 1234 OR [System.Title] CONTAINS '1234')",
    );
    expect(build({ q: '#99' })).toContain('[System.Id] = 99');
    expect(build({ q: 'checkout cart' })).toContain("[System.Title] CONTAINS 'checkout cart'");
  });

  it('escapes user text in every clause', () => {
    const wiql = build({ q: "a'b", tag: "t'g", areaPath: "p'q", types: ["Bug'"] });
    expect(wiql).toContain("'a''b'");
    expect(wiql).toContain("'t''g'");
    expect(wiql).toContain("UNDER 'p''q'");
    expect(wiql).toContain("IN ('Bug''')");
  });

  it('handles unassigned and named assignees', () => {
    expect(build({ assignedTo: 'unassigned' })).toContain("[System.AssignedTo] = ''");
    expect(build({ assignedTo: 'a@b.c' })).toContain("[System.AssignedTo] = 'a@b.c'");
  });

  it('orders by priority then recency', () => {
    expect(build({ sort: 'priority' })).toMatch(
      /ORDER BY \[Microsoft.VSTS.Common.Priority\] ASC, \[System.ChangedDate\] DESC$/,
    );
  });
});
