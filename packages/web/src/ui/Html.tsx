import { useMemo } from 'react';
import { sanitizeHtml } from '@/lib/html';
import { cx } from '@/lib/cx';
import styles from './Prose.module.css';

/** Renders sanitised Azure DevOps HTML (work item descriptions, discussion comments). */
export function Html({ html, className }: { html: string; className?: string }) {
  const clean = useMemo(() => sanitizeHtml(html), [html]);
  // The HTML is sanitised by DOMPurify above, so injecting it is safe.
  return (
    <div className={cx(styles.prose, className)} dangerouslySetInnerHTML={{ __html: clean }} />
  );
}
