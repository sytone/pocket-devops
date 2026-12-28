import { describe, expect, it } from 'vitest';
import { htmlToText, imageLinkLabel, isSimpleHtml, proxiedSrc, sanitizeHtml } from './html';

describe('proxiedSrc', () => {
  it('routes Azure DevOps assets through the media proxy', () => {
    const url = 'https://dev.azure.com/contoso/_apis/wit/attachments/abc?fileName=x.png';
    expect(proxiedSrc(url)).toBe(`/api/media?url=${encodeURIComponent(url)}`);
  });

  it('leaves other URLs alone', () => {
    expect(proxiedSrc('https://example.com/a.png')).toBe('https://example.com/a.png');
    expect(proxiedSrc('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    expect(proxiedSrc('/api/media?url=x')).toBe('/api/media?url=x');
  });
});

describe('sanitizeHtml', () => {
  it('removes scripts and event handlers', () => {
    const clean = sanitizeHtml(
      '<p onclick="x()">hi</p><script>alert(1)</script><img src="x" onerror="y()">',
    );
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).toContain('hi');
  });

  it('opens links safely and proxies images', () => {
    const clean = sanitizeHtml(
      '<a href="https://example.com">x</a><img src="https://dev.azure.com/contoso/a.png">',
    );
    expect(clean).toContain('target="_blank"');
    expect(clean).toContain('rel="noopener noreferrer"');
    expect(clean).toContain('/api/media?url=');
  });
  it('shows a link instead of a third-party image the page would block', () => {
    const clean = sanitizeHtml(
      '<img src="https://img.shields.io/badge/a-b.svg" alt="build badge">',
    );
    expect(clean).not.toContain('<img');
    expect(clean).toContain('href="https://img.shields.io/badge/a-b.svg"');
    expect(clean).toContain('build badge');
  });
});

describe('imageLinkLabel', () => {
  it('prefers the alt text, then the host', () => {
    expect(imageLinkLabel('https://img.shields.io/x.svg', ' badge ')).toBe('badge');
    expect(imageLinkLabel('https://img.shields.io/x.svg', '')).toBe('img.shields.io');
  });
});

describe('isSimpleHtml / htmlToText', () => {
  it('detects formatting that a plain editor would lose', () => {
    expect(isSimpleHtml('<div>hello<br>world</div>')).toBe(true);
    expect(isSimpleHtml('<div>hello <b>bold</b></div>')).toBe(false);
    expect(isSimpleHtml('<ul><li>x</li></ul>')).toBe(false);
  });

  it('extracts readable text', () => {
    expect(htmlToText('<div>Fix <b>the</b>&nbsp;bug</div><div>now</div>')).toBe('Fix the bug now');
  });
});
