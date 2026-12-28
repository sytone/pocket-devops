import { describe, expect, it } from 'vitest';
import type { DirectoryPerson, DirectoryReports } from '@pocket/shared';
import { buildOrgChart, descendantCount, orgChartNotice, visibleNodes } from './orgChart';
import { filterPeople, typedAssignee } from './people';

const entry = (
  id: string,
  name: string,
  extra: Partial<DirectoryPerson> = {},
): DirectoryPerson => ({
  id,
  displayName: name,
  address: `${name.toLowerCase()}@contoso.com`,
  depth: 1,
  managerId: 'a',
  ...extra,
});

const reports = (
  people: DirectoryPerson[],
  extra: Partial<DirectoryReports> = {},
): DirectoryReports => ({
  people,
  unavailableBranches: 0,
  truncated: false,
  withoutAddress: 0,
  loadedAt: '2026-01-01T00:00:00Z',
  ...extra,
});

// Avery (root) -> Bo -> Sam ; Avery -> Dee (on the team under another address) ; Avery -> Nameless.
const chartData = reports([
  entry('a', 'Avery', { depth: 0, managerId: undefined }),
  entry('b', 'Bo'),
  entry('s', 'Sam', { managerId: 'b', depth: 2 }),
  entry('d', 'Dee', { address: 'dee@contoso.com', otherAddress: 'dee.ado@contoso.com' }),
  entry('n', 'Nameless', { address: undefined }),
]);
const teamDee = { id: 'ado-dee', displayName: 'Dee (ADO)', uniqueName: 'Dee.Ado@contoso.com' };

describe('buildOrgChart', () => {
  it('builds the tree, sorted by name, with all levels counted', () => {
    const chart = buildOrgChart(chartData, []);
    expect(chart.roots.map((node) => node.entry.displayName)).toEqual(['Avery']);
    const avery = chart.roots[0]!;
    expect(avery.children.map((node) => node.entry.displayName)).toEqual(['Bo', 'Dee', 'Nameless']);
    expect(descendantCount(avery)).toBe(4);
    expect(chart.managers.get('sam@contoso.com')).toBe('Bo');
  });

  it('shows children only of expanded people', () => {
    const { roots } = buildOrgChart(chartData, []);
    const names = (expanded: string[]) =>
      visibleNodes(roots, new Set(expanded)).map(
        ({ node, level }) => `${level}:${node.entry.displayName}`,
      );
    expect(names([])).toEqual(['0:Avery']);
    expect(names(['a'])).toEqual(['0:Avery', '1:Bo', '1:Dee', '1:Nameless']);
    expect(names(['a', 'b'])).toEqual(['0:Avery', '1:Bo', '2:Sam', '1:Dee', '1:Nameless']);
  });

  it('uses the known identity for someone already listed, so their Azure DevOps address is the one picked', () => {
    const chart = buildOrgChart(chartData, [teamDee]);
    const dee = chart.roots[0]!.children.find((node) => node.entry.id === 'd')!;
    expect(dee.identity).toBe(teamDee);
    expect(chart.extra.map((p) => p.uniqueName)).not.toContain('dee@contoso.com');
    expect(chart.extra.map((p) => p.uniqueName)).toEqual([
      'avery@contoso.com',
      'bo@contoso.com',
      'sam@contoso.com',
    ]);
  });

  it('finds a known person by their directory name and other address, without offering that address separately', () => {
    const chart = buildOrgChart(chartData, [teamDee]);
    const people = [teamDee, ...chart.extra];
    expect(filterPeople(people, 'dee@contoso', chart.aliases)).toEqual([teamDee]);
    expect(typedAssignee(people, 'dee@contoso.com', chart.aliases)).toBeUndefined();
    expect(typedAssignee(people, 'someone@contoso.com', chart.aliases)).toBe('someone@contoso.com');
  });

  it('keeps people without an address in the tree but never as someone to pick', () => {
    const chart = buildOrgChart(chartData, []);
    const nameless = chart.roots[0]!.children.find((node) => node.entry.id === 'n')!;
    expect(nameless.identity).toBeUndefined();
    expect(chart.extra.some((p) => p.displayName === 'Nameless')).toBe(false);
  });
});

describe('orgChartNotice', () => {
  it('says nothing for a complete chart and explains partial ones', () => {
    expect(orgChartNotice(reports([]))).toBeUndefined();
    expect(orgChartNotice(reports([], { unavailableBranches: 2, truncated: true }))).toBe(
      'The org chart may be incomplete: 2 teams could not be read and a size limit was reached.',
    );
    expect(orgChartNotice(reports([], { withoutAddress: 1 }))).toBe(
      "1 person has no address and can't be picked.",
    );
  });
});
