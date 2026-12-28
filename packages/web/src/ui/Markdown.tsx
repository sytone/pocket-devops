import { lazy, Suspense } from 'react';
import { Skeleton } from './States';

const MarkdownView = lazy(() => import('./MarkdownView'));

interface MarkdownProps {
  source: string;
  className?: string;
  /** Maps image paths in the document to loadable URLs (repo-relative README images). */
  resolveImage?: (src: string) => string;
  /** Maps relative link targets; return undefined to leave the link as written. */
  resolveLink?: (href: string) => string | undefined;
}

/** Markdown renderer. The parser is loaded on first use to keep the initial bundle small. */
export function Markdown(props: MarkdownProps) {
  return (
    <Suspense fallback={<Skeleton height={64} radius={12} />}>
      <MarkdownView {...props} />
    </Suspense>
  );
}
