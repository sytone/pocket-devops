import { describe, expect, it } from 'vitest';
import { resolveRepoImage, resolveRepoLink, type MarkdownContext } from './markdown-links';

const context: MarkdownContext = {
  repo: 'storefront',
  dir: '/docs',
  ref: { kind: 'branch', name: 'dev/x' },
  siblings: [
    { name: 'guide', path: '/docs/guide', isFolder: true, objectId: '1' },
    { name: 'intro.md', path: '/docs/intro.md', isFolder: false, objectId: '2' },
  ],
};

describe('resolveRepoImage', () => {
  it('maps relative images to the raw endpoint of the same ref', () => {
    const url = new URL(resolveRepoImage('img/a b.png', context), 'http://x');
    expect(url.pathname).toBe('/api/repos/storefront/raw');
    expect(url.searchParams.get('path')).toBe('/docs/img/a b.png');
    expect(url.searchParams.get('version')).toBe('dev/x');
  });

  it('resolves repo-rooted and parent-relative images', () => {
    expect(
      new URL(resolveRepoImage('/assets/x.png', context), 'http://x').searchParams.get('path'),
    ).toBe('/assets/x.png');
    expect(
      new URL(resolveRepoImage('../x.png', context), 'http://x').searchParams.get('path'),
    ).toBe('/x.png');
  });

  it('leaves external and inline images alone', () => {
    expect(resolveRepoImage('https://example.com/a.png', context)).toBe(
      'https://example.com/a.png',
    );
    expect(resolveRepoImage('data:image/png;base64,AAAA', context)).toBe(
      'data:image/png;base64,AAAA',
    );
    expect(resolveRepoImage('//cdn.example.com/a.png', context)).toBe('//cdn.example.com/a.png');
  });
});

describe('resolveRepoLink', () => {
  it('sends files to the viewer', () => {
    const url = new URL(resolveRepoLink('intro.md#top', context) ?? '', 'http://x');
    expect(url.pathname).toBe('/code/repos/storefront/file');
    expect(url.searchParams.get('path')).toBe('/docs/intro.md');
    expect(url.searchParams.get('ref')).toBe('dev/x');
  });

  it('sends folders to the browser', () => {
    const url = new URL(resolveRepoLink('guide', context) ?? '', 'http://x');
    expect(url.pathname).toBe('/code/repos/storefront');
    expect(url.searchParams.get('path')).toBe('/docs/guide');
  });

  it('leaves anchors, external links and empty targets alone', () => {
    expect(resolveRepoLink('#install', context)).toBeUndefined();
    expect(resolveRepoLink('https://example.com', context)).toBeUndefined();
    expect(resolveRepoLink('mailto:a@b.c', context)).toBeUndefined();
    expect(resolveRepoLink('?x=1', context)).toBeUndefined();
  });
});
