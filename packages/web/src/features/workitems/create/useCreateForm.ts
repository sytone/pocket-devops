import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { IdentityRef, WorkItemTypeInfo } from '@pocket/shared';
import { useCurrentUser } from '@/api/meta';
import { routes } from '@/lib/routes';
import { useToast } from '@/ui';
import { useDefaultTeamId, useTeamIterations } from '../api';
import { useTagDraft } from '../editors/useTagDraft';
import {
  buildCreateInput,
  currentIterationPath,
  isDraftValid,
  pickDefaultType,
  validateDraft,
  type CreateDraft,
} from '../model/createForm';
import { useCreateWorkItem } from '../mutations';

interface Options {
  types: readonly WorkItemTypeInfo[];
  requestedType?: string | null;
  parentId?: number;
}

/** State, defaults and submit for the create form. The view only renders what this hands it. */
export function useCreateForm({ types, requestedType, parentId }: Options) {
  const navigate = useNavigate();
  const toast = useToast();
  const me = useCurrentUser();
  const team = useDefaultTeamId();
  const iterations = useTeamIterations(team.data ?? undefined);
  const create = useCreateWorkItem();
  const tagDraft = useTagDraft([]);
  const [submitted, setSubmitted] = useState(false);
  const [draft, setDraft] = useState<CreateDraft>(() => ({
    type: pickDefaultType(types, requestedType) ?? '',
    title: '',
    description: '',
    tags: [],
    parentId,
  }));

  const defaults = { me: me.data, iterationPath: currentIterationPath(iterations.data) };
  const assignee: IdentityRef | undefined =
    draft.assignee === undefined ? defaults.me : (draft.assignee ?? undefined);
  const errors = validateDraft(draft);

  const submit = async () => {
    setSubmitted(true);
    if (!isDraftValid(draft) || create.isPending) return;
    try {
      const created = await create.mutateAsync(
        buildCreateInput({ ...draft, tags: tagDraft.finalTags() }, defaults),
      );
      toast.success(`Created ${created.type} #${created.id}.`);
      navigate(routes.workItem(created.id), { replace: true });
    } catch {
      // useCreateWorkItem already explained what went wrong; the form stays as it was.
    }
  };

  return {
    draft,
    patch: (changes: Partial<CreateDraft>) => setDraft((current) => ({ ...current, ...changes })),
    assignee,
    iterationPath: draft.iterationPath ?? defaults.iterationPath,
    errors: submitted ? errors : {},
    tagDraft,
    submit,
    creating: create.isPending,
  };
}

export type CreateForm = ReturnType<typeof useCreateForm>;
