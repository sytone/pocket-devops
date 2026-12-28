import type { DiffLine, FileDiff, PullRequestThread, ThreadAnchor } from '@pocket/shared';
import { samePath } from './paths';

export interface DiffThreads {
  /** Threads on the file as a whole (no line). */
  fileLevel: PullRequestThread[];
  /** Line threads whose line is not part of the diff shown (older iteration, or an unchanged line out of view). */
  orphaned: PullRequestThread[];
  /** Threads to render right under a diff line. */
  forLine: (line: DiffLine) => PullRequestThread[];
}

/** Conversation threads anchored to a file, oldest first. System threads never carry a file anchor worth showing. */
export function threadsForFile(
  threads: readonly PullRequestThread[],
  path: string,
): PullRequestThread[] {
  return threads
    .filter((thread) => !thread.isSystem && samePath(thread.anchor?.filePath, path))
    .sort((a, b) => Date.parse(a.publishedDate) - Date.parse(b.publishedDate) || a.id - b.id);
}

/** A multi-line comment is shown after its last line. */
export const anchorLine = (anchor: ThreadAnchor): number | undefined =>
  anchor.endLine ?? anchor.startLine;

const push = (
  map: Map<number, PullRequestThread[]>,
  key: number,
  thread: PullRequestThread,
): void => {
  const list = map.get(key);
  if (list) list.push(thread);
  else map.set(key, [thread]);
};

/**
 * Decide where each thread of a file is drawn. Right-side anchors match the new line number, left-side
 * anchors the old one. Line numbers drift when a thread was written against an earlier iteration, so
 * anything that cannot be placed is returned as `orphaned` instead of being lost.
 */
export function groupThreadsForDiff(
  threads: readonly PullRequestThread[],
  diff: FileDiff,
): DiffThreads {
  const rightLines = new Set<number>();
  const leftLines = new Set<number>();
  for (const hunk of diff.hunks) {
    for (const line of hunk.lines) {
      if (line.type !== 'del' && line.newNumber !== undefined) rightLines.add(line.newNumber);
      if (line.type !== 'add' && line.oldNumber !== undefined) leftLines.add(line.oldNumber);
    }
  }

  const fileLevel: PullRequestThread[] = [];
  const orphaned: PullRequestThread[] = [];
  const right = new Map<number, PullRequestThread[]>();
  const left = new Map<number, PullRequestThread[]>();

  for (const thread of threadsForFile(threads, diff.path)) {
    const lineNumber = thread.anchor ? anchorLine(thread.anchor) : undefined;
    if (!thread.anchor || lineNumber === undefined) {
      fileLevel.push(thread);
    } else if (thread.anchor.side === 'left') {
      if (leftLines.has(lineNumber)) push(left, lineNumber, thread);
      else orphaned.push(thread);
    } else if (rightLines.has(lineNumber)) {
      push(right, lineNumber, thread);
    } else {
      orphaned.push(thread);
    }
  }

  const empty: PullRequestThread[] = [];
  return {
    fileLevel,
    orphaned,
    forLine(line) {
      const onRight =
        line.type !== 'del' && line.newNumber !== undefined
          ? (right.get(line.newNumber) ?? empty)
          : empty;
      const onLeft =
        line.type !== 'add' && line.oldNumber !== undefined
          ? (left.get(line.oldNumber) ?? empty)
          : empty;
      if (onRight.length === 0) return onLeft;
      return onLeft.length === 0 ? onRight : [...onLeft, ...onRight];
    },
  };
}

export interface LineTarget {
  line: number;
  side: 'right';
}

/** Where a new comment lands when this diff line is tapped; deleted lines have no line on the new side. */
export function commentTargetForLine(line: DiffLine): LineTarget | undefined {
  return line.type !== 'del' && line.newNumber !== undefined
    ? { line: line.newNumber, side: 'right' }
    : undefined;
}

/** "Line 13", "Lines 13-15", with a note for the old side of the diff. */
export function formatAnchor(anchor: ThreadAnchor): string {
  const start = anchor.startLine;
  const end = anchor.endLine;
  const suffix = anchor.side === 'left' ? ' (before)' : '';
  if (start === undefined && end === undefined) return 'File';
  if (start !== undefined && end !== undefined && end !== start)
    return `Lines ${start}\u2013${end}${suffix}`;
  return `Line ${end ?? start}${suffix}`;
}
