import {
  CircleDot,
  CircleSlash,
  CircleX,
  CircleCheck,
  MessageSquare,
  type LucideIcon,
} from 'lucide-react';
import type { PullRequestThread, ThreadStatus, Tone } from '@pocket/shared';
import { normalizePath } from './paths';

export type ThreadFilter = 'active' | 'resolved' | 'all';

export const asThreadFilter = (value: string | undefined): ThreadFilter =>
  value === 'resolved' || value === 'all' ? value : 'active';

const RESOLVED: ReadonlySet<ThreadStatus> = new Set<ThreadStatus>([
  'fixed',
  'wontFix',
  'closed',
  'byDesign',
]);

export const isResolved = (status: ThreadStatus): boolean => RESOLVED.has(status);

export interface ThreadStatusPresentation {
  label: string;
  tone: Tone;
  icon: LucideIcon;
}

const PRESENTATION: Record<ThreadStatus, ThreadStatusPresentation> = {
  active: { label: 'Active', tone: 'warning', icon: CircleDot },
  pending: { label: 'Pending', tone: 'info', icon: CircleDot },
  fixed: { label: 'Resolved', tone: 'success', icon: CircleCheck },
  wontFix: { label: "Won't fix", tone: 'neutral', icon: CircleSlash },
  closed: { label: 'Closed', tone: 'neutral', icon: CircleX },
  byDesign: { label: 'By design', tone: 'neutral', icon: CircleSlash },
  unknown: { label: 'Comment', tone: 'neutral', icon: MessageSquare },
};

export const threadStatusPresentation = (status: ThreadStatus): ThreadStatusPresentation =>
  PRESENTATION[status];

/** Statuses a reviewer can move a thread to, with the wording used in the sheet. */
export const THREAD_STATUS_CHOICES: readonly {
  value: Exclude<ThreadStatus, 'unknown' | 'pending'>;
  label: string;
  description: string;
}[] = [
  { value: 'active', label: 'Active', description: 'Still needs attention.' },
  { value: 'fixed', label: 'Resolved', description: 'The issue has been addressed.' },
  { value: 'wontFix', label: "Won't fix", description: 'Acknowledged, but it will not change.' },
  { value: 'closed', label: 'Closed', description: 'No further action needed.' },
  { value: 'byDesign', label: 'By design', description: 'It works as intended.' },
];

/** The one-tap action shown next to a thread: resolve an open one, reopen a closed one. */
export function quickThreadAction(status: ThreadStatus): {
  status: 'active' | 'fixed';
  label: string;
} {
  return isResolved(status)
    ? { status: 'active', label: 'Reactivate' }
    : { status: 'fixed', label: 'Resolve' };
}

/** Sentence for the toast after changing a thread's status. */
export function threadStatusToast(status: ThreadStatus): string {
  switch (status) {
    case 'active':
      return 'Thread reactivated.';
    case 'fixed':
      return 'Thread resolved.';
    case 'wontFix':
      return "Marked as won't fix.";
    case 'byDesign':
      return 'Marked as by design.';
    case 'closed':
      return 'Thread closed.';
    default:
      return 'Thread updated.';
  }
}

export interface ThreadCounts {
  active: number;
  resolved: number;
  all: number;
}

/** System activity (reviewers added, votes, pushes) is not a conversation, so it is never counted. */
export function countThreads(threads: readonly PullRequestThread[]): ThreadCounts {
  const conversation = threads.filter((thread) => !thread.isSystem);
  const resolved = conversation.filter((thread) => isResolved(thread.status)).length;
  return { active: conversation.length - resolved, resolved, all: conversation.length };
}

const byDate = (a: PullRequestThread, b: PullRequestThread): number =>
  Date.parse(a.publishedDate) - Date.parse(b.publishedDate) || a.id - b.id;

/** Conversation threads matching the filter, oldest first. System threads only show when asked for. */
export function filterThreads(
  threads: readonly PullRequestThread[],
  filter: ThreadFilter,
  includeSystem: boolean,
): PullRequestThread[] {
  return threads
    .filter((thread) => {
      if (thread.isSystem) return includeSystem;
      if (filter === 'all') return true;
      return filter === 'resolved' ? isResolved(thread.status) : !isResolved(thread.status);
    })
    .sort(byDate);
}

/** The comment a reply attaches to: the first one of the thread. */
export function rootCommentId(thread: Pick<PullRequestThread, 'comments'>): number | undefined {
  return (
    thread.comments.find((comment) => comment.parentCommentId === undefined) ?? thread.comments[0]
  )?.id;
}

export interface FileThreadCount {
  active: number;
  total: number;
}

/** Conversation threads per file (keyed by normalized path), for the badges in the changed-files list. */
export function countThreadsByFile(
  threads: readonly PullRequestThread[],
): Map<string, FileThreadCount> {
  const counts = new Map<string, FileThreadCount>();
  for (const thread of threads) {
    if (thread.isSystem || !thread.anchor) continue;
    const key = normalizePath(thread.anchor.filePath);
    const entry = counts.get(key) ?? { active: 0, total: 0 };
    entry.total++;
    if (!isResolved(thread.status)) entry.active++;
    counts.set(key, entry);
  }
  return counts;
}
