import type { ClassificationNode, WorkItemTypeInfo } from '@pocket/shared';
import { CACHE_POLICIES, type CacheFactory } from '../../core/cache-policy';
import { unique } from '../../core/collections';
import { mapClassificationNode, mapType } from './mapping/metadata';
import type { WorkItemGateway } from './work-item.gateway';

const CLOSED_CATEGORIES = new Set(['Completed', 'Removed']);

/** Cached, per-project reference data: types and states, area/iteration trees, tags. */
export class WorkItemMetadataService {
  private readonly types;
  private readonly classification;
  private readonly tags;

  constructor(
    private readonly gateway: WorkItemGateway,
    caches: CacheFactory,
  ) {
    this.types = caches.create<WorkItemTypeInfo[]>(CACHE_POLICIES.processMetadata);
    this.classification = caches.create<ClassificationNode>(CACHE_POLICIES.processMetadata);
    this.tags = caches.create<string[]>(CACHE_POLICIES.tags);
  }

  /** After a save that set tags: new tags must show up in this project's suggestions straight away. */
  forgetTags(project: string): void {
    this.tags.invalidate(project);
  }

  getTypes(project: string): Promise<WorkItemTypeInfo[]> {
    return this.types.getOrLoad(project, async () =>
      (await this.gateway.getTypes(project))
        .filter((type) => !type.isDisabled)
        .map(mapType)
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  /**
   * State names that mean "finished" in every work item type that uses them. A name that is
   * open for any type is left out so open work is never hidden by the "open" filter.
   */
  async getClosedStates(project: string): Promise<string[]> {
    const types = await this.getTypes(project);
    const closed: string[] = [];
    const open = new Set<string>();
    for (const state of types.flatMap((type) => type.states)) {
      if (CLOSED_CATEGORIES.has(state.category)) closed.push(state.name);
      else open.add(state.name);
    }
    return unique(closed).filter((name) => !open.has(name));
  }

  getClassification(project: string, kind: 'areas' | 'iterations'): Promise<ClassificationNode> {
    return this.classification.getOrLoad(`${kind}:${project}`, async () =>
      mapClassificationNode(await this.gateway.getClassification(project, kind)),
    );
  }

  getTags(project: string): Promise<string[]> {
    return this.tags.getOrLoad(project, async () => (await this.gateway.getTags(project)).sort());
  }

  /** Tag suggestions for the picker: prefix matches first, then substring matches. */
  async searchTags(project: string, query: string, limit: number): Promise<string[]> {
    const tags = await this.getTags(project);
    const needle = query.trim().toLowerCase();
    if (!needle) return tags.slice(0, limit);
    const starts = tags.filter((tag) => tag.toLowerCase().startsWith(needle));
    const contains = tags.filter(
      (tag) => !tag.toLowerCase().startsWith(needle) && tag.toLowerCase().includes(needle),
    );
    return [...starts, ...contains].slice(0, limit);
  }
}
