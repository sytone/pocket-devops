import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  PullRequestComment,
  PullRequestDetail,
  PullRequestThread,
  ReviewVote,
  ThreadStatus,
  UpdateDescriptionInput,
} from '@pocket/shared';
import { api, ApiError } from '@/api/client';
import { useToast } from '@/ui';
import { applyDetail, prKeys } from './api';
import {
  ACTION_COPY,
  AUTO_COMPLETE_SUCCESS,
  COMPLETE_SUCCESS,
  type PullRequestAction,
} from './model/actions';
import {
  actionBody,
  replyBody,
  threadBody,
  threadStatusBody,
  voteBody,
  type CompletionChoices,
  type NewThread,
} from './model/payloads';
import { voteToast } from './model/votes';
import { threadStatusToast } from './model/threads';

/** Server message plus its hint ("what to do about it"), because a toast is all the user will see. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError)
    return error.hint ? `${error.message} ${error.hint}` : error.message;
  return error instanceof Error ? error.message : 'Something went wrong.';
}

const base = (id: number): string => `/api/pullrequests/${id}`;

export function useUpdateDescription(id: number) {
  const client = useQueryClient();
  const toast = useToast();
  const queryKey = prKeys.detail(id);
  return useMutation({
    // Fail offline rather than queuing a write that might resume under another project.
    networkMode: 'always',
    mutationFn: (input: UpdateDescriptionInput) =>
      api.patch<{ description: string }>(`${base(id)}/description`, input),
    onSuccess: ({ description }) => {
      void client.cancelQueries({ queryKey });
      client.setQueryData<PullRequestDetail>(queryKey, (pr) => pr && { ...pr, description });
      void client.invalidateQueries({ queryKey: prKeys.lists });
      void client.invalidateQueries({ queryKey: prKeys.threads(id) });
      toast.success('Description saved.');
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void client.invalidateQueries({ queryKey });
      }
    },
  });
}

export function useVote(id: number) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (vote: ReviewVote) =>
      api.post<PullRequestDetail>(`${base(id)}/vote`, voteBody(vote)),
    onSuccess: (detail, vote) => {
      applyDetail(client, detail);
      void client.invalidateQueries({ queryKey: prKeys.threads(id) });
      toast.success(voteToast(vote));
    },
    onError: (error) => toast.error(describeError(error)),
  });
}

export interface ActionRequest {
  action: PullRequestAction;
  choices?: CompletionChoices;
}

const successMessage = (action: PullRequestAction): string => {
  if (action === 'complete') return COMPLETE_SUCCESS;
  if (action === 'setAutoComplete') return AUTO_COMPLETE_SUCCESS;
  return ACTION_COPY[action].success;
};

/** Complete, auto-complete, abandon, reactivate, draft, publish: all one endpoint, all change the whole page. */
export function useAction(id: number) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ action, choices }: ActionRequest) =>
      api.post<PullRequestDetail>(`${base(id)}/actions`, actionBody(action, choices)),
    onSuccess: (detail, { action }) => {
      applyDetail(client, detail);
      void client.invalidateQueries({ queryKey: prKeys.policies(id) });
      void client.invalidateQueries({ queryKey: prKeys.threads(id) });
      toast.success(successMessage(action));
    },
    onError: (error) => toast.error(describeError(error)),
  });
}

const upsertThread = (
  threads: PullRequestThread[] | undefined,
  next: PullRequestThread,
): PullRequestThread[] => {
  const list = threads ?? [];
  return list.some((thread) => thread.id === next.id)
    ? list.map((thread) => (thread.id === next.id ? next : thread))
    : [...list, next];
};

export function useCreateThread(id: number) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (thread: NewThread) =>
      api.post<PullRequestThread>(`${base(id)}/threads`, threadBody(thread)),
    onSuccess: (thread) => {
      client.setQueryData<PullRequestThread[]>(prKeys.threads(id), (current) =>
        upsertThread(current, thread),
      );
      void client.invalidateQueries({ queryKey: prKeys.threads(id) });
      toast.success('Comment added.');
    },
    onError: (error) => toast.error(describeError(error)),
  });
}

export interface ReplyRequest {
  threadId: number;
  content: string;
  parentCommentId: number;
}

export function useReply(id: number) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ threadId, content, parentCommentId }: ReplyRequest) =>
      api.post<PullRequestComment>(
        `${base(id)}/threads/${threadId}/comments`,
        replyBody(content, parentCommentId),
      ),
    onSuccess: (comment, { threadId }) => {
      client.setQueryData<PullRequestThread[]>(prKeys.threads(id), (current) =>
        current?.map((thread) =>
          thread.id === threadId && !thread.comments.some((existing) => existing.id === comment.id)
            ? { ...thread, comments: [...thread.comments, comment] }
            : thread,
        ),
      );
      void client.invalidateQueries({ queryKey: prKeys.threads(id) });
      toast.success('Reply added.');
    },
    onError: (error) => toast.error(describeError(error)),
  });
}

export interface ThreadStatusRequest {
  threadId: number;
  status: Exclude<ThreadStatus, 'unknown'>;
}

export function useSetThreadStatus(id: number) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ threadId, status }: ThreadStatusRequest) =>
      api.patch<PullRequestThread>(`${base(id)}/threads/${threadId}`, threadStatusBody(status)),
    onSuccess: (thread, { status }) => {
      client.setQueryData<PullRequestThread[]>(prKeys.threads(id), (current) =>
        upsertThread(current, thread),
      );
      void client.invalidateQueries({ queryKey: prKeys.threads(id) });
      toast.success(threadStatusToast(status));
    },
    onError: (error) => toast.error(describeError(error)),
  });
}
