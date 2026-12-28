import type { DirectoryPerson, DirectoryReports, IdentityRef } from '@pocket/shared';

/** One person in the org chart as the picker shows them. */
export interface OrgNode {
  entry: DirectoryPerson;
  /** Who to assign: the matching team member or current identity when known, so their address is the one Azure DevOps uses. Absent when the directory has no usable address. */
  identity?: IdentityRef;
  children: OrgNode[];
}

export interface OrgChart {
  /** Top of the tree (the chosen root), plus anyone whose manager is not in the result. */
  roots: OrgNode[];
  /** Directory people not already in `known`, for searching alongside the team. */
  extra: IdentityRef[];
  /** Manager's name by the lower-cased address of each assignable person. */
  managers: Map<string, string>;
  /**
   * The directory's name and addresses for each assignable person (by lower-cased address), kept even when
   * a known identity wins, so searching by their other address or name still finds them.
   */
  aliases: Map<string, string[]>;
}

const lower = (value: string) => value.trim().toLowerCase();

/**
 * Merges the directory with the people the picker already knows (you, the current assignee, the team).
 * A directory person who matches a known identity by either address is that identity, so the same
 * person is never offered twice and the address shown is the one Azure DevOps knows.
 */
export function buildOrgChart(
  reports: DirectoryReports | undefined,
  known: readonly IdentityRef[],
): OrgChart {
  const chart: OrgChart = { roots: [], extra: [], managers: new Map(), aliases: new Map() };
  if (!reports) return chart;

  const byAddress = new Map(known.map((person) => [lower(person.uniqueName), person]));
  const nodes = new Map<string, OrgNode>();
  for (const entry of reports.people) {
    let identity: IdentityRef | undefined;
    if (entry.address) {
      identity =
        byAddress.get(lower(entry.address)) ??
        (entry.otherAddress ? byAddress.get(lower(entry.otherAddress)) : undefined);
      if (!identity) {
        identity = { id: entry.address, displayName: entry.displayName, uniqueName: entry.address };
        byAddress.set(lower(entry.address), identity);
        if (entry.otherAddress) byAddress.set(lower(entry.otherAddress), identity);
        chart.extra.push(identity);
      }
    }
    if (identity) {
      const key = lower(identity.uniqueName);
      const names = [entry.displayName, entry.address, entry.otherAddress].filter(
        (text): text is string => Boolean(text),
      );
      chart.aliases.set(key, [...(chart.aliases.get(key) ?? []), ...names]);
    }
    nodes.set(entry.id, { entry, identity, children: [] });
  }

  for (const node of nodes.values()) {
    const manager = node.entry.managerId ? nodes.get(node.entry.managerId) : undefined;
    if (manager) {
      manager.children.push(node);
      if (node.identity)
        chart.managers.set(lower(node.identity.uniqueName), manager.entry.displayName);
    } else chart.roots.push(node);
  }
  const byName = (a: OrgNode, b: OrgNode) => a.entry.displayName.localeCompare(b.entry.displayName);
  for (const node of nodes.values()) node.children.sort(byName);
  return chart;
}

/** The rows to show when browsing: each node, then its children when it is expanded. */
export function visibleNodes(
  roots: readonly OrgNode[],
  expanded: ReadonlySet<string>,
): { node: OrgNode; level: number }[] {
  const rows: { node: OrgNode; level: number }[] = [];
  const visit = (node: OrgNode, level: number) => {
    rows.push({ node, level });
    if (expanded.has(node.entry.id)) for (const child of node.children) visit(child, level + 1);
  };
  for (const root of roots) visit(root, 0);
  return rows;
}

/** Everyone in the tree, counting all levels below a node. */
export const descendantCount = (node: OrgNode): number =>
  node.children.reduce((total, child) => total + 1 + descendantCount(child), 0);

/** What to tell the user about how complete the org chart is, if anything. */
export function orgChartNotice(reports: DirectoryReports): string | undefined {
  const parts: string[] = [];
  if (reports.unavailableBranches > 0)
    parts.push(
      `${reports.unavailableBranches} ${reports.unavailableBranches === 1 ? 'team' : 'teams'} could not be read`,
    );
  if (reports.truncated) parts.push('a size limit was reached');
  const missing = reports.withoutAddress
    ? `${reports.withoutAddress} ${reports.withoutAddress === 1 ? 'person has' : 'people have'} no address and can't be picked.`
    : '';
  if (parts.length === 0) return missing || undefined;
  return `The org chart may be incomplete: ${parts.join(' and ')}.${missing ? ` ${missing}` : ''}`;
}
