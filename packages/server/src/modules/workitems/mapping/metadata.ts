import type {
  BacklogLevel,
  ClassificationNode,
  QueryTreeNode,
  TeamIteration,
  WorkItemTypeInfo,
} from '@pocket/shared';
import type {
  RawBacklogLevel,
  RawClassificationNode,
  RawQueryNode,
  RawTeamIteration,
  RawWorkItemType,
} from '../raw-types';

export function mapType(raw: RawWorkItemType): WorkItemTypeInfo {
  return {
    name: raw.name,
    color: (raw.color ?? '808080').replace('#', ''),
    icon: raw.icon?.id,
    description: raw.description,
    isDisabled: raw.isDisabled,
    states: (raw.states ?? []).map((state) => ({
      name: state.name,
      color: (state.color ?? '808080').replace('#', ''),
      category: state.category ?? 'Proposed',
    })),
  };
}

export function mapQueryNode(raw: RawQueryNode): QueryTreeNode {
  return {
    id: raw.id,
    name: raw.name,
    path: raw.path,
    isFolder: raw.isFolder === true,
    isPublic: raw.isPublic !== false,
    hasChildren: raw.hasChildren === true || (raw.children?.length ?? 0) > 0,
    queryType: raw.queryType,
    children: raw.children?.map(mapQueryNode),
  };
}

/**
 * Classification paths come back as `\Project\Area\Team\Sub`. Work items store them as
 * `Project\Team\Sub`, so the structure-type segment is removed.
 */
export function toFieldPath(path: string): string {
  const segments = path.split('\\').filter(Boolean);
  if (segments.length >= 2) segments.splice(1, 1);
  return segments.join('\\');
}

export function mapClassificationNode(raw: RawClassificationNode): ClassificationNode {
  return {
    id: raw.id,
    name: raw.name,
    path: toFieldPath(raw.path ?? `\\${raw.name}`),
    children: (raw.children ?? []).map(mapClassificationNode),
  };
}

export function mapIteration(raw: RawTeamIteration): TeamIteration {
  const frame = raw.attributes?.timeFrame;
  return {
    id: raw.id,
    name: raw.name,
    path: raw.path,
    startDate: raw.attributes?.startDate ?? undefined,
    finishDate: raw.attributes?.finishDate ?? undefined,
    timeFrame: frame === 'current' || frame === 'future' ? frame : 'past',
  };
}

export function mapBacklogLevel(raw: RawBacklogLevel): BacklogLevel {
  return {
    id: raw.id,
    name: raw.name,
    rank: raw.rank,
    isHidden: raw.isHidden === true,
    workItemTypes: (raw.workItemTypes ?? []).map((type) => type.name),
  };
}
