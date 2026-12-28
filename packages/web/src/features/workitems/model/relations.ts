import type { WorkItemRelation, WorkItemRelationKind } from '@pocket/shared';
import { routes } from '@/lib/routes';

export interface LinkGroup {
  key: string;
  title: string;
  relations: WorkItemRelation[];
}

const GROUPS: readonly { key: string; title: string; kinds: readonly WorkItemRelationKind[] }[] = [
  { key: 'parent', title: 'Parent', kinds: ['parent'] },
  { key: 'child', title: 'Children', kinds: ['child'] },
  { key: 'related', title: 'Related', kinds: ['related'] },
  { key: 'predecessor', title: 'Predecessors', kinds: ['predecessor'] },
  { key: 'successor', title: 'Successors', kinds: ['successor'] },
  { key: 'duplicate', title: 'Duplicates', kinds: ['duplicate', 'duplicateOf'] },
  { key: 'tests', title: 'Tests', kinds: ['tests', 'testedBy'] },
  { key: 'affects', title: 'Affects', kinds: ['affects', 'affectedBy'] },
  { key: 'pullRequest', title: 'Pull requests', kinds: ['pullRequest'] },
  { key: 'commit', title: 'Commits', kinds: ['commit'] },
  { key: 'build', title: 'Builds', kinds: ['build'] },
  { key: 'branch', title: 'Branches', kinds: ['branch'] },
  { key: 'hyperlink', title: 'Links', kinds: ['hyperlink'] },
  { key: 'other', title: 'Other', kinds: ['other'] },
];

/** Relations shown on the Links tab, grouped in a stable, meaningful order. Attachments are excluded. */
export function groupRelations(relations: readonly WorkItemRelation[]): LinkGroup[] {
  return GROUPS.map(({ key, title, kinds }) => ({
    key,
    title,
    relations: relations.filter((relation) => kinds.includes(relation.kind)),
  })).filter((group) => group.relations.length > 0);
}

/** Number of links that belong on the Links tab (everything except attachments). */
export const countLinks = (relations: readonly WorkItemRelation[]): number =>
  relations.filter((relation) => relation.kind !== 'attachment').length;

export const attachmentsOf = (relations: readonly WorkItemRelation[]): WorkItemRelation[] =>
  relations.filter((relation) => relation.kind === 'attachment');

const WORK_ITEM_URL = /\/workItems\/(\d+)(?:[/?#]|$)/i;

/** The linked work item's id, taken from the resolved item or, failing that, from the link address. */
export function linkedWorkItemId(relation: WorkItemRelation): number | undefined {
  if (relation.workItem) return relation.workItem.id;
  if (relation.artifact || relation.kind === 'attachment' || relation.kind === 'hyperlink')
    return undefined;
  const match = WORK_ITEM_URL.exec(relation.url);
  return match?.[1] ? Number(match[1]) : undefined;
}

export interface LinkTarget {
  /** In-app route. */
  to?: string;
  /** External address, opened in a new tab. */
  href?: string;
  title: string;
  subtitle?: string;
}

/** Where a non-work-item relation leads, and how it should be described. */
export function linkTarget(relation: WorkItemRelation): LinkTarget {
  const workItemId = linkedWorkItemId(relation);
  if (workItemId !== undefined) {
    return {
      to: routes.workItem(workItemId),
      title: relation.workItem?.title ?? `Work item ${workItemId}`,
      subtitle: `#${workItemId}`,
    };
  }
  const artifact = relation.artifact;
  switch (artifact?.type) {
    case 'pullRequest':
      return {
        to: routes.pullRequest(artifact.pullRequestId),
        title: `Pull request !${artifact.pullRequestId}`,
      };
    case 'commit':
      return {
        to: routes.commit(artifact.repoId, artifact.commitId),
        title: `Commit ${artifact.commitId.slice(0, 8)}`,
      };
    case 'build':
      return {
        to: routes.run(artifact.buildId),
        title: `Build ${artifact.buildId}`,
        subtitle: relation.label,
      };
    case 'branch':
      return {
        to: routes.repo(artifact.repoId, { tab: 'files', ref: artifact.branch }),
        title: artifact.branch,
      };
    case 'other':
      return { title: relation.label, subtitle: artifact.uri };
    default:
      break;
  }
  if (relation.kind === 'hyperlink') {
    const text = relation.name && relation.name !== relation.url ? relation.name : undefined;
    return {
      href: relation.url,
      title: text ?? relation.url,
      subtitle: text ? relation.url : undefined,
    };
  }
  return { title: relation.label };
}

/** A relation's comment, when someone added one while linking. */
export const relationComment = (relation: WorkItemRelation): string | undefined =>
  relation.comment?.trim() || undefined;
