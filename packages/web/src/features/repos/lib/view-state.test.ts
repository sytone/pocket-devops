import { describe, expect, it } from 'vitest';
import { parseRepoView, serializeRepoView, viewForTab, type RepoView } from './view-state';

const view = (patch: Partial<RepoView> = {}): RepoView => ({
  tab: 'files',
  ref: undefined,
  path: '/',
  ...patch,
});

describe('parseRepoView', () => {
  it('uses defaults for an empty query', () => {
    expect(parseRepoView(new URLSearchParams())).toEqual(view());
  });

  it('reads tab, ref and path', () => {
    const parsed = parseRepoView(new URLSearchParams('tab=commits&ref=tag%3Av1&path=src%2Fapp'));
    expect(parsed).toEqual({ tab: 'commits', ref: { kind: 'tag', name: 'v1' }, path: '/src/app' });
  });

  it('ignores an unknown tab', () => {
    expect(parseRepoView(new URLSearchParams('tab=wat')).tab).toBe('files');
  });
});

describe('serializeRepoView', () => {
  it('writes nothing for the default view', () => {
    expect(serializeRepoView(view(), 'main').toString()).toBe('');
  });

  it('leaves the default branch out', () => {
    expect(
      serializeRepoView(view({ ref: { kind: 'branch', name: 'main' } }), 'main').toString(),
    ).toBe('');
    expect(
      serializeRepoView(view({ ref: { kind: 'branch', name: 'dev' } }), 'main').get('ref'),
    ).toBe('dev');
  });

  it('round-trips a full view', () => {
    const full = view({ tab: 'commits', ref: { kind: 'tag', name: 'v1' }, path: '/a/b.ts' });
    expect(parseRepoView(serializeRepoView(full, 'main'))).toEqual(full);
  });
});

describe('viewForTab', () => {
  it('keeps the path when moving between tabs', () => {
    expect(viewForTab(view({ path: '/src' }), 'commits')).toEqual(
      view({ tab: 'commits', path: '/src' }),
    );
  });

  it('returns to the folder of a file whose history was open', () => {
    expect(viewForTab(view({ tab: 'commits', path: '/src/app/main.ts' }), 'files').path).toBe(
      '/src/app',
    );
  });

  it('keeps a folder history path when returning to Files', () => {
    expect(viewForTab(view({ tab: 'commits', path: '/src' }), 'files').path).toBe('/src');
  });

  it('is a no-op for the current tab', () => {
    const current = view({ tab: 'tags' });
    expect(viewForTab(current, 'tags')).toBe(current);
  });
});
