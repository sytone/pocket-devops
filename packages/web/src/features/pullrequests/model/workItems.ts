import type { Tone } from '@pocket/shared';

const DONE = new Set(['closed', 'done', 'completed', 'resolved', 'fixed', 'shipped']);
const REMOVED = new Set(['removed', 'cut', 'abandoned', 'cancelled', 'canceled']);
const IN_PROGRESS = new Set([
  'active',
  'committed',
  'in progress',
  'doing',
  'approved',
  'development',
  'in review',
]);

/** Work item processes name states differently; map the common ones to a tone and leave the rest neutral. */
export function workItemStateTone(state: string | undefined): Tone {
  const key = state?.trim().toLowerCase() ?? '';
  if (DONE.has(key)) return 'success';
  if (REMOVED.has(key)) return 'neutral';
  if (IN_PROGRESS.has(key)) return 'info';
  return 'neutral';
}
