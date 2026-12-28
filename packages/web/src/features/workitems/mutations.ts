import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  AddCommentInput,
  CreateWorkItemInput,
  IdentityRef,
  UpdateWorkItemInput,
  WorkItemComment,
  WorkItemDetail,
} from '@pocket/shared';
import { api } from '@/api/client';
import { useToast } from '@/ui';
import { isCollectionKey, wiKeys } from './api';
import { errorText } from './model/errors';
import { applyUpdate, buildUpdate, type WorkItemDraft } from './model/patch';

interface UpdateVars {
  update: UpdateWorkItemInput;
  /** The person being assigned, so the screen can show their name and photo immediately. */
  assignee?: IdentityRef;
}

/** Saves changes to one work item with an instant, reversible update of the screen. */
export function useUpdateWorkItem(id: number) {
  const client = useQueryClient();
  const toast = useToast();
  const mutationKey = ['workitems', 'update', id];

  return useMutation({
    mutationKey,
    mutationFn: ({ update }: UpdateVars) =>
      api.patch<WorkItemDetail>(`/api/workitems/${id}`, update),
    onMutate: async ({ update, assignee }) => {
      await client.cancelQueries({ queryKey: wiKeys.detail(id) });
      const previous = client.getQueryData<WorkItemDetail>(wiKeys.detail(id));
      if (previous) client.setQueryData(wiKeys.detail(id), applyUpdate(previous, update, assignee));
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) client.setQueryData(wiKeys.detail(id), context.previous);
      toast.error(errorText(error, 'Could not save the change.'));
    },
    onSuccess: (saved, { update }) => {
      // New tags must be offered by the tag picker straight away (the server drops its copy too).
      if (update.tags !== undefined) void client.invalidateQueries({ queryKey: wiKeys.allTags });
      // While another save is still in flight its optimistic value must not be overwritten.
      if (client.isMutating({ mutationKey }) <= 1) client.setQueryData(wiKeys.detail(id), saved);
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey }) <= 1)
        void client.invalidateQueries({ queryKey: wiKeys.detail(id) });
      void client.invalidateQueries({ queryKey: wiKeys.history(id) });
      void client.invalidateQueries({ predicate: (query) => isCollectionKey(query.queryKey) });
    },
  });
}

/**
 * What every editor uses to save: give it the edited fields and it sends only what changed.
 * `save` resolves true when the change was stored (or nothing needed storing) and false when it failed
 * (the user has already been told), so editors know whether to close.
 */
export function useSaveWorkItem(item: WorkItemDetail) {
  const mutation = useUpdateWorkItem(item.id);
  const { mutateAsync } = mutation;

  const save = useCallback(
    async (draft: Partial<WorkItemDraft>, assignee?: IdentityRef): Promise<boolean> => {
      const update = buildUpdate(item, draft);
      if (!update) return true;
      try {
        await mutateAsync({ update, assignee });
        return true;
      } catch {
        return false;
      }
    },
    [item, mutateAsync],
  );

  return { save, saving: mutation.isPending };
}

export function useCreateWorkItem() {
  const client = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (input: CreateWorkItemInput) => api.post<WorkItemDetail>('/api/workitems', input),
    onSuccess: (created, input) => {
      client.setQueryData(wiKeys.detail(created.id), created);
      if (input.tags?.length) void client.invalidateQueries({ queryKey: wiKeys.allTags });
      if (input.parentId)
        void client.invalidateQueries({ queryKey: wiKeys.detail(input.parentId) });
      void client.invalidateQueries({ predicate: (query) => isCollectionKey(query.queryKey) });
    },
    onError: (error) => toast.error(errorText(error, 'Could not create the work item.')),
  });
}

export function useAddComment(id: number) {
  const client = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (input: AddCommentInput) =>
      api.post<WorkItemComment[]>(`/api/workitems/${id}/comments`, input),
    onSuccess: (comments) => {
      client.setQueryData(wiKeys.comments(id), comments);
      void client.invalidateQueries({ queryKey: wiKeys.detail(id) });
      void client.invalidateQueries({ queryKey: wiKeys.history(id) });
    },
    onError: (error) => toast.error(errorText(error, 'Could not post the comment.')),
  });
}
