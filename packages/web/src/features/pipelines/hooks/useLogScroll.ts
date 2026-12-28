import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const NEAR_BOTTOM_PX = 160;

const pageHeight = () => document.documentElement.scrollHeight;
const isNearBottom = () => pageHeight() - (window.scrollY + window.innerHeight) < NEAR_BOTTOM_PX;

export const scrollPageToEnd = () => window.scrollTo({ top: pageHeight() });

/**
 * Keeps what the reader is looking at in place when content is added above it. Call the returned function just
 * before prepending; once `dependency` changes the scroll position is corrected by the height that was added.
 */
export function useScrollAnchor(dependency: unknown): () => void {
  const anchor = useRef<{ height: number; top: number } | undefined>(undefined);
  useLayoutEffect(() => {
    const saved = anchor.current;
    if (!saved) return;
    anchor.current = undefined;
    window.scrollTo({ top: saved.top + (pageHeight() - saved.height) });
  }, [dependency]);
  return useCallback(() => {
    anchor.current = { height: pageHeight(), top: window.scrollY };
  }, []);
}

/** While `active`, stays pinned to the bottom as `dependency` changes, unless the reader has scrolled up. */
export function useFollowTail(active: boolean, dependency: unknown): void {
  const following = useRef(true);
  useEffect(() => {
    if (!active) return undefined;
    const onScroll = () => {
      following.current = isNearBottom();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [active]);

  useLayoutEffect(() => {
    if (active && following.current) scrollPageToEnd();
  }, [active, dependency]);
}
