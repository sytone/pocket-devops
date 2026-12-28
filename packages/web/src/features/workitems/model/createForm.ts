import type {
  CreateWorkItemInput,
  IdentityRef,
  TeamIteration,
  WorkItemTypeInfo,
} from '@pocket/shared';
import { cleanTags } from './patch';
import { textToFieldHtml } from './richtext';
import { validateTitle } from './validation';

/** Everything the create form collects. Optional values mean "not chosen, use the default". */
export interface CreateDraft {
  type: string;
  title: string;
  /** Plain text; converted to HTML when sent. */
  description: string;
  /** undefined = the default (me), null = unassigned on purpose. */
  assignee?: IdentityRef | null;
  priority?: number;
  iterationPath?: string;
  areaPath?: string;
  tags: string[];
  parentId?: number;
}

export interface CreateDefaults {
  me?: IdentityRef;
  iterationPath?: string;
}

const DEFAULT_TYPE = 'task';

/** The type to start on: the one asked for in the URL, else Task, else the first enabled type. */
export function pickDefaultType(
  types: readonly WorkItemTypeInfo[],
  requested?: string | null,
): string | undefined {
  const usable = types.filter((type) => !type.isDisabled);
  const find = (name: string | null | undefined) =>
    name ? usable.find((type) => type.name.toLowerCase() === name.trim().toLowerCase()) : undefined;
  return (find(requested) ?? find(DEFAULT_TYPE) ?? usable[0])?.name;
}

/** The current iteration of the team, used as the starting iteration for new items. */
export function currentIterationPath(
  iterations: readonly TeamIteration[] | undefined,
): string | undefined {
  return iterations?.find((iteration) => iteration.timeFrame === 'current')?.path;
}

/** Field errors that stop the form from being submitted. */
export function validateDraft(draft: Pick<CreateDraft, 'type' | 'title'>): {
  type?: string;
  title?: string;
} {
  return {
    type: draft.type ? undefined : 'Choose a type.',
    title: validateTitle(draft.title),
  };
}

export const isDraftValid = (draft: Pick<CreateDraft, 'type' | 'title'>): boolean => {
  const errors = validateDraft(draft);
  return !errors.type && !errors.title;
};

/** The request body for a new item. Unchosen optional fields are left out so the server applies its own defaults. */
export function buildCreateInput(
  draft: CreateDraft,
  defaults: CreateDefaults = {},
): CreateWorkItemInput {
  const assignee = draft.assignee === undefined ? defaults.me : (draft.assignee ?? undefined);
  const iterationPath = draft.iterationPath ?? defaults.iterationPath;
  const description = textToFieldHtml(draft.description);
  const tags = cleanTags(draft.tags);

  const input: CreateWorkItemInput = { type: draft.type, title: draft.title.trim() };
  if (description) input.description = description;
  if (assignee) input.assignedTo = assignee.uniqueName;
  if (draft.priority !== undefined) input.priority = draft.priority;
  if (tags.length > 0) input.tags = tags;
  if (draft.areaPath) input.areaPath = draft.areaPath;
  if (iterationPath) input.iterationPath = iterationPath;
  if (draft.parentId !== undefined) input.parentId = draft.parentId;
  return input;
}

/** A positive whole number from `?parent=`, otherwise undefined. */
export function parseParentId(value: string | null | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}
