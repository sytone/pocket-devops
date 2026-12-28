import type { ChangeType, FileChange, Tone } from '@pocket/shared';
import { splitPath } from './paths';

const LABELS: Record<ChangeType, string> = {
  add: 'Added',
  edit: 'Modified',
  delete: 'Deleted',
  rename: 'Renamed',
  other: 'Changed',
};

const TONES: Record<ChangeType, Tone> = {
  add: 'success',
  edit: 'warning',
  delete: 'danger',
  rename: 'info',
  other: 'neutral',
};

export const changeLabel = (type: ChangeType): string => LABELS[type];
export const changeTone = (type: ChangeType): Tone => TONES[type];

/** Splits a path into its folder (with trailing slash, for muted display) and file name. */
export function splitDisplayPath(path: string): { dir: string; name: string } {
  const parts = splitPath(path);
  const name = parts.pop() ?? '';
  return { dir: parts.length ? `${parts.join('/')}/` : '', name };
}

/** Folder entries add noise to a file list; the git API reports them alongside their files. */
export const fileChangesOnly = (changes: readonly FileChange[]): FileChange[] =>
  changes.filter((change) => !change.isFolder);

export function filterChanges(changes: readonly FileChange[], query: string): FileChange[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...changes];
  return changes.filter(
    (change) =>
      change.path.toLowerCase().includes(needle) ||
      change.originalPath?.toLowerCase().includes(needle),
  );
}

export function countByType(changes: readonly FileChange[]): Partial<Record<ChangeType, number>> {
  const counts: Partial<Record<ChangeType, number>> = {};
  for (const change of changes) counts[change.changeType] = (counts[change.changeType] ?? 0) + 1;
  return counts;
}

/** "3 added · 1 modified" in a stable order, for summaries. */
export function summarizeChanges(changes: readonly FileChange[]): string {
  const counts = countByType(changes);
  return (Object.keys(LABELS) as ChangeType[])
    .filter((type) => counts[type])
    .map((type) => `${counts[type]} ${LABELS[type].toLowerCase()}`)
    .join(' · ');
}
