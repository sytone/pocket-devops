import type {
  ArtifactRef,
  WorkItemRelation,
  WorkItemRelationKind,
  WorkItemSummary,
} from '@pocket/shared';
import { mediaUrl } from '../../../core/mapping';
import { fieldLabel } from '../fields';
import type { RawRelation } from '../raw-types';

const LINK_KINDS: Record<string, { kind: WorkItemRelationKind; label: string }> = {
  'System.LinkTypes.Hierarchy-Reverse': { kind: 'parent', label: 'Parent' },
  'System.LinkTypes.Hierarchy-Forward': { kind: 'child', label: 'Child' },
  'System.LinkTypes.Related': { kind: 'related', label: 'Related' },
  'System.LinkTypes.Dependency-Reverse': { kind: 'predecessor', label: 'Predecessor' },
  'System.LinkTypes.Dependency-Forward': { kind: 'successor', label: 'Successor' },
  'System.LinkTypes.Duplicate-Forward': { kind: 'duplicate', label: 'Duplicate' },
  'System.LinkTypes.Duplicate-Reverse': { kind: 'duplicateOf', label: 'Duplicate of' },
  'Microsoft.VSTS.Common.TestedBy-Forward': { kind: 'testedBy', label: 'Tested by' },
  'Microsoft.VSTS.Common.TestedBy-Reverse': { kind: 'tests', label: 'Tests' },
  'Microsoft.VSTS.Common.Affects-Forward': { kind: 'affects', label: 'Affects' },
  'Microsoft.VSTS.Common.Affects-Reverse': { kind: 'affectedBy', label: 'Affected by' },
};

/** Extracts the numeric id from `…/_apis/wit/workItems/123`. */
export function workItemIdFromUrl(url: string): number | undefined {
  const id = Number(url.split('/').pop());
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** Parses `vstfs:///…` artifact URIs stored on ArtifactLink relations. */
export function parseArtifactLink(uri: string): ArtifactRef {
  const match = /^vstfs:\/\/\/(Git\/PullRequestId|Git\/Commit|Git\/Ref|Build\/Build)\/(.+)$/i.exec(
    uri,
  );
  if (!match) return { type: 'other', uri };
  const [, kind = '', rest = ''] = match;
  const decoded = decodeURIComponent(rest);

  if (/^build\/build$/i.test(kind)) {
    const buildId = Number(decoded);
    return Number.isInteger(buildId) ? { type: 'build', buildId } : { type: 'other', uri };
  }

  const [, repoId = '', ...tail] = decoded.split('/');
  const value = tail.join('/');
  if (/pullrequestid/i.test(kind)) {
    const pullRequestId = Number(value);
    return Number.isInteger(pullRequestId)
      ? { type: 'pullRequest', repoId, pullRequestId }
      : { type: 'other', uri };
  }
  if (/commit/i.test(kind)) return { type: 'commit', repoId, commitId: value };
  return { type: 'branch', repoId, branch: value.replace(/^GB/, '') };
}

const ARTIFACT_LABELS: Record<ArtifactRef['type'], { kind: WorkItemRelationKind; label: string }> =
  {
    pullRequest: { kind: 'pullRequest', label: 'Pull request' },
    commit: { kind: 'commit', label: 'Commit' },
    branch: { kind: 'branch', label: 'Branch' },
    build: { kind: 'build', label: 'Build' },
    other: { kind: 'other', label: 'Link' },
  };

export function mapRelation(
  raw: RawRelation,
  related: ReadonlyMap<number, WorkItemSummary>,
): WorkItemRelation {
  const base = { rel: raw.rel, url: raw.url, comment: raw.attributes?.comment };

  const link = LINK_KINDS[raw.rel];
  if (link) {
    const id = workItemIdFromUrl(raw.url);
    return { ...base, ...link, workItem: id ? related.get(id) : undefined };
  }
  if (raw.rel === 'ArtifactLink') {
    const artifact = parseArtifactLink(raw.url);
    const label = ARTIFACT_LABELS[artifact.type];
    return { ...base, ...label, label: raw.attributes?.name ?? label.label, artifact };
  }
  if (raw.rel === 'AttachedFile') {
    const name = raw.attributes?.name ?? 'attachment';
    return {
      ...base,
      kind: 'attachment',
      label: 'Attachment',
      name,
      sizeBytes: raw.attributes?.resourceSize,
      url: `${mediaUrl(raw.url)}&name=${encodeURIComponent(name)}`,
    };
  }
  if (raw.rel === 'Hyperlink') {
    return { ...base, kind: 'hyperlink', label: 'Link', name: raw.attributes?.comment ?? raw.url };
  }
  return {
    ...base,
    kind: 'other',
    label: raw.attributes?.name ?? fieldLabel(raw.rel.split('.').pop() ?? raw.rel),
  };
}

/** Ids of every work item a detail view needs summaries for. */
export function relatedWorkItemIds(relations: RawRelation[] = []): number[] {
  const ids = new Set<number>();
  for (const relation of relations) {
    if (!LINK_KINDS[relation.rel]) continue;
    const id = workItemIdFromUrl(relation.url);
    if (id) ids.add(id);
  }
  return [...ids];
}

/** One-line description of a relation, for the history of a work item. */
export function describeRelation(relation: RawRelation): string {
  const link = LINK_KINDS[relation.rel];
  const id = workItemIdFromUrl(relation.url);
  if (link) return id ? `${link.label} #${id}` : link.label;
  if (relation.rel === 'ArtifactLink') return relation.attributes?.name ?? 'Link';
  if (relation.rel === 'AttachedFile')
    return `Attachment ${relation.attributes?.name ?? ''}`.trim();
  return relation.attributes?.name ?? 'Link';
}
