import { describe, expect, it } from 'vitest';
import {
  isRealDate,
  mapIdentity,
  mapIdentityOrUnknown,
  mediaUrl,
  shortRefName,
  toBranchRef,
} from './mapping';

describe('mapIdentity', () => {
  it('maps a person and proxies the avatar', () => {
    const identity = mapIdentity({
      id: 'u1',
      displayName: 'Avery Smith',
      uniqueName: 'avery@contoso.com',
      _links: {
        avatar: { href: 'https://dev.azure.com/contoso/_apis/GraphProfile/MemberAvatars/x' },
      },
    });
    expect(identity).toEqual({
      id: 'u1',
      displayName: 'Avery Smith',
      uniqueName: 'avery@contoso.com',
      imageUrl: `/api/media?url=${encodeURIComponent('https://dev.azure.com/contoso/_apis/GraphProfile/MemberAvatars/x')}`,
    });
  });

  it('ignores legacy avatar URLs that our token cannot fetch', () => {
    const identity = mapIdentity({
      id: 'u',
      displayName: 'A',
      imageUrl: 'https://dev.azure.com/contoso/_api/_common/identityImage?id=1',
    });
    expect(identity?.imageUrl).toBeUndefined();
  });

  it('strips the project scope from group names and hides opaque unique names', () => {
    const group = mapIdentity({
      id: 'g1',
      displayName: '[FabrikamWeb]\\Platform Team',
      uniqueName: 'vstfs:///Classification/TeamProject/abc\\Platform Team',
      isContainer: true,
    });
    expect(group?.displayName).toBe('Platform Team');
    expect(group?.uniqueName).toBe('Platform Team');
  });

  it('parses "Name <email>" strings and display names that embed an id', () => {
    expect(mapIdentity('Ada Lovelace <ada@contoso.com>')).toMatchObject({
      displayName: 'Ada Lovelace',
      uniqueName: 'ada@contoso.com',
    });
    expect(mapIdentity({ displayName: 'Build Service <1234>', uniqueName: '' })).toMatchObject({
      displayName: 'Build Service',
      uniqueName: '1234',
    });
  });

  it('returns undefined for nothing, and a placeholder when a person is mandatory', () => {
    expect(mapIdentity(undefined)).toBeUndefined();
    expect(mapIdentity({})).toBeUndefined();
    expect(mapIdentityOrUnknown(null).displayName).toBe('Unknown');
  });
});

describe('refs', () => {
  it('shortens and qualifies branch names', () => {
    expect(shortRefName('refs/heads/feature/x')).toBe('feature/x');
    expect(shortRefName('refs/tags/v1')).toBe('v1');
    expect(shortRefName('refs/pull/12/merge')).toBe('refs/pull/12/merge');
    expect(shortRefName(undefined)).toBe('');
    expect(toBranchRef('main')).toBe('refs/heads/main');
    expect(toBranchRef('refs/tags/v1')).toBe('refs/tags/v1');
  });
});

describe('misc', () => {
  it('builds media proxy URLs', () => {
    expect(mediaUrl(undefined)).toBeUndefined();
    expect(mediaUrl('https://a/b?c=d')).toBe('/api/media?url=https%3A%2F%2Fa%2Fb%3Fc%3Dd');
  });

  it('treats 0001-01-01 as no date', () => {
    expect(isRealDate('0001-01-01T00:00:00Z')).toBe(false);
    expect(isRealDate(undefined)).toBe(false);
    expect(isRealDate('2026-01-01T00:00:00Z')).toBe(true);
  });
});
