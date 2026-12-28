import { useEffect, useRef } from 'react';

/**
 * Calls `callback` every `delayMs` while `enabled` and the page is visible. The latest callback is always used,
 * so callers can close over fresh state without restarting the timer.
 */
export function useVisibleInterval(callback: () => void, delayMs: number, enabled: boolean): void {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });

  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') latest.current();
    }, delayMs);
    return () => window.clearInterval(id);
  }, [delayMs, enabled]);
}
