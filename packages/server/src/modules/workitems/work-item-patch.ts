import type { UpdateWorkItemInput } from '@pocket/shared';
import { EFFORT_FIELDS, FIELD } from './fields';
import type { JsonPatchOperation } from './work-item.gateway';

const field = (name: string, value: unknown): JsonPatchOperation => ({
  op: 'add',
  path: `/fields/${name}`,
  value,
});

export interface PatchContext {
  /** Effort field this work item type uses (StoryPoints / Effort / Size). */
  effortField?: string;
}

/** Translates the friendly update payload into a JSON Patch document. Pure and testable. */
export function toPatchOperations(
  input: UpdateWorkItemInput,
  context: PatchContext = {},
): JsonPatchOperation[] {
  const ops: JsonPatchOperation[] = [];

  if (input.title !== undefined) ops.push(field(FIELD.title, input.title));
  if (input.state !== undefined) ops.push(field(FIELD.state, input.state));
  // An empty string clears the assignee.
  if (input.assignedTo !== undefined) ops.push(field(FIELD.assignedTo, input.assignedTo ?? ''));
  if (input.priority !== undefined) ops.push(field(FIELD.priority, input.priority));
  if (input.tags !== undefined) ops.push(field(FIELD.tags, input.tags.join('; ')));
  if (input.description !== undefined) ops.push(field(FIELD.description, input.description));
  if (input.acceptanceCriteria !== undefined)
    ops.push(field(FIELD.acceptanceCriteria, input.acceptanceCriteria));
  if (input.reproSteps !== undefined) ops.push(field(FIELD.reproSteps, input.reproSteps));
  if (input.areaPath !== undefined) ops.push(field(FIELD.areaPath, input.areaPath));
  if (input.iterationPath !== undefined) ops.push(field(FIELD.iterationPath, input.iterationPath));
  if (input.severity !== undefined) ops.push(field(FIELD.severity, input.severity));
  if (input.remainingWork !== undefined) ops.push(field(FIELD.remainingWork, input.remainingWork));
  if (input.effort !== undefined)
    ops.push(field(context.effortField ?? EFFORT_FIELDS[0]!, input.effort));

  return ops;
}

export interface CreateContext {
  parentUrl?: string;
}

/** JSON Patch for creating a work item, including an optional parent link. */
export function toCreateOperations(
  input: {
    title: string;
    description?: string;
    assignedTo?: string;
    priority?: number;
    tags?: string[];
    areaPath?: string;
    iterationPath?: string;
  },
  context: CreateContext = {},
): JsonPatchOperation[] {
  const ops: JsonPatchOperation[] = [field(FIELD.title, input.title)];
  if (input.description) ops.push(field(FIELD.description, input.description));
  if (input.assignedTo) ops.push(field(FIELD.assignedTo, input.assignedTo));
  if (input.priority !== undefined) ops.push(field(FIELD.priority, input.priority));
  if (input.tags?.length) ops.push(field(FIELD.tags, input.tags.join('; ')));
  if (input.areaPath) ops.push(field(FIELD.areaPath, input.areaPath));
  if (input.iterationPath) ops.push(field(FIELD.iterationPath, input.iterationPath));
  if (context.parentUrl) {
    ops.push({
      op: 'add',
      path: '/relations/-',
      value: { rel: 'System.LinkTypes.Hierarchy-Reverse', url: context.parentUrl },
    });
  }
  return ops;
}
