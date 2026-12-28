import ReactMarkdown, { type Components } from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { imageLinkLabel, isThirdPartyImage, proxiedSrc } from '@/lib/html';
import { cx } from '@/lib/cx';
import styles from './Prose.module.css';

interface MarkdownViewProps {
  source: string;
  className?: string;
  resolveImage?: (src: string) => string;
  resolveLink?: (href: string) => string | undefined;
}

// Bots and people paste HTML into markdown (<details>, <img>, <br>); keep the safe subset.
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'details', 'summary', 'div', 'span', 'u'],
  attributes: {
    ...defaultSchema.attributes,
    '*': [...(defaultSchema.attributes?.['*'] ?? []), 'align'],
    details: ['open'],
    img: [...(defaultSchema.attributes?.img ?? []), 'width', 'height'],
  },
};

const isExternal = (href: string): boolean => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href);

export default function MarkdownView({
  source,
  className,
  resolveImage,
  resolveLink,
}: MarkdownViewProps) {
  const components = useMemo<Components>(
    () => ({
      a({ href, children }) {
        if (!href) return <span>{children}</span>;
        const mapped =
          isExternal(href) || href.startsWith('#') ? href : (resolveLink?.(href) ?? href);
        if (mapped.startsWith('/') && !mapped.startsWith('//'))
          return <Link to={mapped}>{children}</Link>;
        return (
          <a
            href={mapped}
            target={mapped.startsWith('#') ? undefined : '_blank'}
            rel="noopener noreferrer"
          >
            {children}
          </a>
        );
      },
      img({ src, alt }) {
        if (!src) return null;
        const resolved = isExternal(src) ? proxiedSrc(src) : (resolveImage?.(src) ?? src);
        if (isThirdPartyImage(resolved))
          return (
            <a href={resolved} target="_blank" rel="noopener noreferrer">
              {imageLinkLabel(resolved, alt)}
            </a>
          );
        return <img src={resolved} alt={alt ?? ''} loading="lazy" decoding="async" />;
      },
    }),
    [resolveImage, resolveLink],
  );

  return (
    <div className={cx(styles.prose, className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        components={components}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
