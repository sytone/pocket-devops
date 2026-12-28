import { useEffect, useState } from 'react';
import type * as HighlightModule from '@/lib/highlight';

type Highlighter = typeof HighlightModule;

let loading: Promise<Highlighter> | undefined;

/** Loads highlight.js once, on first use, and returns it once ready (null until then). */
export function useHighlighter(enabled = true): Highlighter | null {
  const [module, setModule] = useState<Highlighter | null>(null);

  useEffect(() => {
    if (!enabled || module) return undefined;
    let cancelled = false;
    loading ??= import('@/lib/highlight');
    void loading.then((loaded) => {
      if (!cancelled) setModule(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, module]);

  return module;
}
