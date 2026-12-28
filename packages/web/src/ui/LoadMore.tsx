import { useEffect, useRef } from 'react';
import { Button } from './Button';
import { Spinner } from './States';
import styles from './LoadMore.module.css';

export interface LoadMoreProps {
  hasMore: boolean;
  loading: boolean;
  onLoad: () => void;
  /** The last attempt to load the next page failed: stop auto-loading and offer a retry. */
  error?: boolean;
  label?: string;
}

/**
 * Loads the next page when scrolled into view; the button is the fallback and the keyboard path.
 * After a failure it waits for the user instead of retrying in a loop.
 */
export function LoadMore({ hasMore, loading, onLoad, error, label = 'Load more' }: LoadMoreProps) {
  const ref = useRef<HTMLDivElement>(null);
  const loadRef = useRef(onLoad);
  useEffect(() => {
    loadRef.current = onLoad;
  });

  useEffect(() => {
    const node = ref.current;
    if (!node || !hasMore || loading || error || typeof IntersectionObserver === 'undefined')
      return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && loadRef.current(),
      {
        rootMargin: '400px 0px',
      },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, error]);

  if (!hasMore) return null;
  return (
    <div ref={ref} className={styles.root}>
      {loading ? (
        <Spinner label="Loading more" />
      ) : error ? (
        <div className={styles.failed} role="alert">
          <span>Could not load more.</span>
          <Button variant="secondary" size="sm" onClick={onLoad}>
            Try again
          </Button>
        </div>
      ) : (
        <Button variant="ghost" onClick={onLoad}>
          {label}
        </Button>
      )}
    </div>
  );
}
