import { describe, expect, it } from 'vitest';
import {
  createThreadSchema,
  pullRequestActionSchema,
  pullRequestListQuerySchema,
  replySchema,
  threadStatusSchema,
  voteSchema,
} from '@pocket/shared';
import { makeDetail } from '../testing';
import {
  MERGE_STRATEGIES,
  actionBody,
  defaultCompletionChoices,
  mergeStrategyLabel,
  replyBody,
  threadBody,
  threadStatusBody,
  voteBody,
} from './payloads';
import { VOTE_CHOICES } from './votes';
import { THREAD_STATUS_CHOICES } from './threads';
import { toListQuery } from './filters';

describe('request bodies match the shared schemas the server enforces', () => {
  it('votes: every choice in the sheet is a value the server accepts', () => {
    for (const choice of VOTE_CHOICES)
      expect(voteSchema.safeParse(voteBody(choice.value)).success).toBe(true);
  });

  it('thread status: every choice in the sheet is accepted', () => {
    for (const choice of THREAD_STATUS_CHOICES) {
      expect(threadStatusSchema.safeParse(threadStatusBody(choice.value)).success).toBe(true);
    }
  });

  it('replies are trimmed and carry the parent comment', () => {
    const body = replyBody('  thanks  ', 4);
    expect(body).toEqual({ content: 'thanks', parentCommentId: 4 });
    expect(replySchema.safeParse(body).success).toBe(true);
  });

  it('threads: a general comment sends only the text', () => {
    const body = threadBody({ content: '  hello \n' });
    expect(body).toEqual({ content: 'hello' });
    expect(createThreadSchema.safeParse(body).success).toBe(true);
  });

  it('threads: a line comment sends file, line and side', () => {
    const body = threadBody({ content: 'nit', filePath: '/src/a.ts', line: 12, side: 'right' });
    expect(body).toEqual({ content: 'nit', filePath: '/src/a.ts', line: 12, side: 'right' });
    expect(createThreadSchema.safeParse(body).success).toBe(true);
  });

  it('threads: a file comment has no line, and a stray line without a file is dropped', () => {
    expect(threadBody({ content: 'x', filePath: '/a.ts' })).toEqual({
      content: 'x',
      filePath: '/a.ts',
    });
    expect(threadBody({ content: 'x', line: 3 })).toEqual({ content: 'x' });
  });

  it('actions: simple actions carry no options', () => {
    for (const action of [
      'abandon',
      'reactivate',
      'draft',
      'publish',
      'cancelAutoComplete',
    ] as const) {
      const body = actionBody(action, {
        mergeStrategy: 'squash',
        deleteSourceBranch: true,
        transitionWorkItems: true,
      });
      expect(body).toEqual({ action });
      expect(pullRequestActionSchema.safeParse(body).success).toBe(true);
    }
  });

  it('actions: completing sends the chosen options for every strategy', () => {
    for (const { value } of MERGE_STRATEGIES) {
      const body = actionBody('complete', {
        mergeStrategy: value,
        deleteSourceBranch: true,
        transitionWorkItems: false,
      });
      expect(body).toEqual({
        action: 'complete',
        mergeStrategy: value,
        deleteSourceBranch: true,
        transitionWorkItems: false,
      });
      expect(pullRequestActionSchema.safeParse(body).success).toBe(true);
    }
    const auto = actionBody('setAutoComplete', {
      mergeStrategy: 'rebase',
      deleteSourceBranch: false,
      transitionWorkItems: true,
    });
    expect(pullRequestActionSchema.safeParse(auto).success).toBe(true);
  });

  it('list query: default filters and a search are accepted, empty ones are left out', () => {
    const query = toListQuery({ role: 'any', status: 'active', repo: '', q: '  ' });
    expect(query).toEqual({ status: 'active', role: 'any', limit: 30 });
    const full = toListQuery({
      role: 'reviewingMe',
      status: 'all',
      repo: 'Storefront',
      q: ' 123 ',
    });
    expect(full).toMatchObject({ repo: 'Storefront', q: '123' });
    expect(pullRequestListQuerySchema.safeParse(full).success).toBe(true);
  });
});

describe('completion choices', () => {
  it('start from the server defaults', () => {
    expect(defaultCompletionChoices(makeDetail())).toEqual({
      mergeStrategy: 'noFastForward',
      deleteSourceBranch: false,
      transitionWorkItems: true,
    });
  });

  it('keep what auto-complete was already set to, including a legacy squash flag', () => {
    const options = {
      deleteSourceBranch: true,
      squashMerge: false,
      bypassPolicy: false,
      transitionWorkItems: false,
    };
    expect(
      defaultCompletionChoices({ completionOptions: { ...options, mergeStrategy: 'rebase' } }),
    ).toEqual({
      mergeStrategy: 'rebase',
      deleteSourceBranch: true,
      transitionWorkItems: false,
    });
    expect(
      defaultCompletionChoices({ completionOptions: { ...options, squashMerge: true } })
        .mergeStrategy,
    ).toBe('squash');
  });

  it('labels strategies and falls back to the first one', () => {
    expect(mergeStrategyLabel('squash')).toBe('Squash merge');
    expect(mergeStrategyLabel(undefined)).toBe('Merge (no fast-forward)');
  });
});
