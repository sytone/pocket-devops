import { useCallback, useState } from 'react';
import { useProject } from '@/app/ProjectProvider';
import { readStoredJson, storageKey, writeStoredJson } from '@/lib/storage';
import { rememberQuery } from './query';

function read(key: string): string[] {
  const parsed = readStoredJson(key);
  return Array.isArray(parsed)
    ? parsed.filter((entry): entry is string => typeof entry === 'string')
    : [];
}

/** Recent queries, kept on this device only and per project: a query names that project's code and items. */
export function useRecentSearches() {
  const { organization, project } = useProject();
  const key = storageKey('recentSearches', { organization, project });
  const [state, setState] = useState(() => ({ key, recent: read(key) }));
  // Switching project swaps in that project's list.
  const recent = state.key === key ? state.recent : read(key);

  const remember = useCallback(
    (query: string) => {
      setState((current) => {
        const list = current.key === key ? current.recent : read(key);
        const next = rememberQuery(list, query);
        if (next.length === list.length && next.every((entry, index) => entry === list[index]))
          return current.key === key ? current : { key, recent: list };
        writeStoredJson(key, next);
        return { key, recent: next };
      });
    },
    [key],
  );

  const clear = useCallback(() => {
    writeStoredJson(key, []);
    setState({ key, recent: [] });
  }, [key]);

  return { recent, remember, clear };
}
