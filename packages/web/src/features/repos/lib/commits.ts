import type { GitUser } from '@pocket/shared';

export interface MessageParts {
  title: string;
  /** Everything after the first line, with surrounding blank lines removed. */
  body: string;
}

/** Splits a commit message into its subject and body, keeping the body's own line breaks. */
export function splitMessage(message: string, title?: string): MessageParts {
  const text = message.replace(/\r\n?/g, '\n').trim();
  const newline = text.indexOf('\n');
  const first = newline === -1 ? text : text.slice(0, newline);
  const rest = newline === -1 ? '' : text.slice(newline + 1);
  return { title: title?.trim() || first.trim(), body: rest.replace(/^\n+/, '').trimEnd() };
}

const COMMITTER_GRACE_MS = 60_000;

/**
 * Azure DevOps always reports a committer; only show it when it tells the reader something new:
 * a different person, or a time that clearly differs from the authoring time (amend, rebase, cherry-pick).
 */
export function committerDiffers(author: GitUser, committer: GitUser | undefined): boolean {
  if (!committer) return false;
  if (committer.name.trim().toLowerCase() !== author.name.trim().toLowerCase()) return true;
  if ((committer.email ?? '').toLowerCase() !== (author.email ?? '').toLowerCase()) return true;
  const gap = Math.abs(Date.parse(committer.date) - Date.parse(author.date));
  return Number.isFinite(gap) && gap > COMMITTER_GRACE_MS;
}

/** "Parent" for one parent, "Parent 1" / "Parent 2" for a merge. */
export const parentLabel = (index: number, count: number): string =>
  count > 1 ? `Parent ${index + 1}` : 'Parent';
