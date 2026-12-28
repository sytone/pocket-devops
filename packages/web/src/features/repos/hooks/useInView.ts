import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * True once the element has come near the viewport, and stays true. Lets long lists request
 * expensive per-row data only for rows the person actually scrolls to.
 * Without IntersectionObserver (old browsers, jsdom) everything counts as visible.
 */
export function useInView<T extends Element>(
  rootMargin = '200px 0px',
): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const node = ref.current;
    if (seen || !node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen, rootMargin]);

  return [ref, seen];
}
