import DOMPurify from 'dompurify';

/** Hosts whose images need the server's authenticated media proxy to load. */
const AUTHENTICATED_HOSTS =
  /^(dev\.azure\.com|[a-z0-9-]+\.visualstudio\.com|[a-z0-9-]+\.vsassets\.io|[a-z0-9-]+\.vsblob\.visualstudio\.com)$/i;

/** Rewrites an Azure DevOps asset URL to the same-origin media proxy; other URLs are returned unchanged. */
export function proxiedSrc(src: string): string {
  if (src.startsWith('/api/media') || src.startsWith('data:') || src.startsWith('blob:'))
    return src;
  try {
    const url = new URL(src);
    return AUTHENTICATED_HOSTS.test(url.hostname)
      ? `/api/media?url=${encodeURIComponent(src)}`
      : src;
  } catch {
    return src;
  }
}

/**
 * The page's policy only lets images load from this app, so a third-party image (a status badge in a
 * bot comment) would show as a broken picture. Callers show a link to it instead.
 */
export const isThirdPartyImage = (src: string): boolean => /^(?:https?:)?\/\//i.test(src);

/** A short label for a link that stands in for a third-party image. */
export function imageLinkLabel(src: string, alt?: string | null): string {
  const text = alt?.trim();
  if (text) return text;
  try {
    return new URL(src, 'https://x').hostname;
  } catch {
    return 'image';
  }
}

let hooked = false;

function installHooks(): void {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node instanceof HTMLImageElement) {
      const src = node.getAttribute('src');
      const proxied = src ? proxiedSrc(src) : undefined;
      if (src && proxied && isThirdPartyImage(proxied)) {
        const link = document.createElement('a');
        link.setAttribute('href', proxied);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        link.textContent = imageLinkLabel(proxied, node.getAttribute('alt'));
        node.replaceWith(link);
        return;
      }
      if (proxied) node.setAttribute('src', proxied);
      node.setAttribute('loading', 'lazy');
    }
    if (node instanceof HTMLAnchorElement && node.getAttribute('href')) {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  });
}

/** Sanitises HTML coming from Azure DevOps (work item fields, comments) before it is rendered. */
export function sanitizeHtml(html: string): string {
  installHooks();
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  });
}

/** True when the HTML contains nothing but plain text, line breaks and simple blocks. */
export function isSimpleHtml(html: string): boolean {
  return !/<(?!\/?(?:div|p|br|span)\b)[a-z]/i.test(html);
}

/** Plain-text preview of an HTML fragment, for list rows. */
export function htmlToText(html: string): string {
  const template = document.createElement('template');
  // Block boundaries become spaces so "<div>a</div><div>b</div>" reads "a b", not "ab".
  template.innerHTML = sanitizeHtml(html).replace(
    /<\/(?:div|p|li|h[1-6]|tr|blockquote)>|<br\s*\/?>/gi,
    ' $&',
  );
  return (template.content.textContent ?? '').replace(/\s+/g, ' ').trim();
}
