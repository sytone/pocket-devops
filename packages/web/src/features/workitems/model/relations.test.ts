import { describe, expect, it } from 'vitest';
import { relation, summary } from '../testing';
import {
  attachmentsOf,
  countLinks,
  groupRelations,
  linkedWorkItemId,
  linkTarget,
  relationComment,
} from './relations';

describe('groupRelations', () => {
  it('orders groups meaningfully, merges kinds and omits empty groups and attachments', () => {
    const groups = groupRelations([
      relation({ kind: 'pullRequest' }),
      relation({ kind: 'related' }),
      relation({ kind: 'duplicateOf' }),
      relation({ kind: 'parent' }),
      relation({ kind: 'duplicate' }),
      relation({ kind: 'attachment' }),
    ]);
    expect(groups.map((group) => group.key)).toEqual([
      'parent',
      'related',
      'duplicate',
      'pullRequest',
    ]);
    expect(groups.find((group) => group.key === 'duplicate')?.relations).toHaveLength(2);
  });

  it('returns nothing when there are no relations', () => {
    expect(groupRelations([])).toEqual([]);
  });
});

describe('countLinks / attachmentsOf', () => {
  const relations = [
    relation({ kind: 'attachment', name: 'a.png' }),
    relation({ kind: 'child' }),
    relation({ kind: 'build' }),
  ];

  it('counts everything except attachments', () => {
    expect(countLinks(relations)).toBe(2);
    expect(attachmentsOf(relations).map((entry) => entry.name)).toEqual(['a.png']);
  });
});

describe('linkedWorkItemId', () => {
  it('prefers the resolved work item', () => {
    expect(linkedWorkItemId(relation({ workItem: summary({ id: 42 }) }))).toBe(42);
  });

  it('falls back to the id in the link address', () => {
    expect(linkedWorkItemId(relation({ url: 'https://x/_apis/wit/workItems/777' }))).toBe(777);
    expect(
      linkedWorkItemId(relation({ url: 'https://x/_apis/wit/workItems/777?api-version=7' })),
    ).toBe(777);
  });

  it('ignores artifacts, hyperlinks and attachments', () => {
    expect(
      linkedWorkItemId(relation({ kind: 'hyperlink', url: 'https://x/workItems/9' })),
    ).toBeUndefined();
    expect(
      linkedWorkItemId(relation({ kind: 'attachment', url: 'https://x/workItems/9' })),
    ).toBeUndefined();
    expect(
      linkedWorkItemId(
        relation({
          kind: 'pullRequest',
          url: 'https://x/workItems/9',
          artifact: { type: 'build', buildId: 1 },
        }),
      ),
    ).toBeUndefined();
  });
});

describe('linkTarget', () => {
  it('routes artifacts inside the app', () => {
    expect(
      linkTarget(
        relation({
          kind: 'pullRequest',
          artifact: { type: 'pullRequest', repoId: 'r', pullRequestId: 12 },
        }),
      ),
    ).toMatchObject({
      to: '/code/pr/12',
      title: 'Pull request !12',
    });
    expect(
      linkTarget(
        relation({
          kind: 'commit',
          artifact: { type: 'commit', repoId: 'repo-guid', commitId: 'abcdef1234567' },
        }),
      ),
    ).toMatchObject({
      to: '/code/repos/repo-guid/commit/abcdef1234567',
      title: 'Commit abcdef12',
    });
    expect(
      linkTarget(
        relation({ kind: 'build', label: 'Build', artifact: { type: 'build', buildId: 99 } }),
      ),
    ).toMatchObject({
      to: '/pipelines/run/99',
      title: 'Build 99',
    });
  });

  it('opens hyperlinks externally, using the name as the title when it differs', () => {
    expect(
      linkTarget(relation({ kind: 'hyperlink', url: 'https://a.test/x', name: 'Spec' })),
    ).toEqual({
      href: 'https://a.test/x',
      title: 'Spec',
      subtitle: 'https://a.test/x',
    });
    expect(
      linkTarget(
        relation({ kind: 'hyperlink', url: 'https://a.test/x', name: 'https://a.test/x' }),
      ),
    ).toEqual({
      href: 'https://a.test/x',
      title: 'https://a.test/x',
      subtitle: undefined,
    });
  });

  it('links unresolved work items by number', () => {
    expect(linkTarget(relation({ url: 'https://x/workItems/55' }))).toEqual({
      to: '/work/55',
      title: 'Work item 55',
      subtitle: '#55',
    });
  });

  it('falls back to the label for anything unknown', () => {
    expect(linkTarget(relation({ kind: 'other', label: 'Weird', url: 'vstfs:///x' }))).toEqual({
      title: 'Weird',
    });
  });
});

describe('relationComment', () => {
  it('trims and hides blank comments', () => {
    expect(relationComment(relation({ comment: '  see this ' }))).toBe('see this');
    expect(relationComment(relation({ comment: '   ' }))).toBeUndefined();
    expect(relationComment(relation())).toBeUndefined();
  });
});
