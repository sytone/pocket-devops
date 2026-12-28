import { structuredPatch } from 'diff';
import type { ChangeType, DiffHunk, DiffLine, FileDiff } from '@pocket/shared';
import { looksBinary, readCapped } from '../../core/stream-utils';
import type { GitGateway } from './git.gateway';

/** Largest file (per side) we will diff on a phone-sized budget. */
export const MAX_DIFF_BYTES = 1_000_000;
const CONTEXT_LINES = 3;
// Bounds worst-case CPU (roughly quadratic in edits) so one huge diff cannot stall the event loop.
const MAX_EDIT_LENGTH = 2_000;

export interface DiffInput {
  path: string;
  originalPath?: string;
  changeType: ChangeType;
  /** Blob ids; either may be absent for adds and deletes. */
  oldObjectId?: string;
  newObjectId?: string;
}

interface Side {
  text: string;
  isBinary: boolean;
  tooLarge: boolean;
}

const EMPTY_SIDE: Side = { text: '', isBinary: false, tooLarge: false };

/** Pure: turns two texts into numbered hunks. Returns undefined when the diff is too costly. */
export function diffTexts(
  oldText: string,
  newText: string,
): { hunks: DiffHunk[]; additions: number; deletions: number } | undefined {
  const patch = structuredPatch('a', 'b', oldText, newText, '', '', {
    context: CONTEXT_LINES,
    maxEditLength: MAX_EDIT_LENGTH,
  });
  if (!patch) return undefined;

  let additions = 0;
  let deletions = 0;
  const hunks = patch.hunks.map((hunk): DiffHunk => {
    let oldNumber = hunk.oldStart;
    let newNumber = hunk.newStart;
    const lines: DiffLine[] = [];
    for (const raw of hunk.lines) {
      const marker = raw[0];
      const text = raw.slice(1);
      if (marker === '\\') continue; // "No newline at end of file"
      if (marker === '+') {
        additions++;
        lines.push({ type: 'add', text, newNumber: newNumber++ });
      } else if (marker === '-') {
        deletions++;
        lines.push({ type: 'del', text, oldNumber: oldNumber++ });
      } else {
        lines.push({ type: 'ctx', text, oldNumber: oldNumber++, newNumber: newNumber++ });
      }
    }
    return {
      oldStart: hunk.oldStart,
      oldLines: hunk.oldLines,
      newStart: hunk.newStart,
      newLines: hunk.newLines,
      lines,
    };
  });
  return { hunks, additions, deletions };
}

/** Builds file diffs from git blobs, so it works for commits and pull request iterations alike. */
export class GitDiffService {
  constructor(private readonly gateway: GitGateway) {}

  async diff(project: string, repo: string, input: DiffInput): Promise<FileDiff> {
    const [before, after] = await Promise.all([
      this.readSide(project, repo, input.oldObjectId),
      this.readSide(project, repo, input.newObjectId),
    ]);

    const base = {
      path: input.path,
      originalPath: input.originalPath,
      changeType: input.changeType,
      additions: 0,
      deletions: 0,
      hunks: [] as DiffHunk[],
    };

    if (before.isBinary || after.isBinary) return { ...base, isBinary: true, tooLarge: false };
    if (before.tooLarge || after.tooLarge) return { ...base, isBinary: false, tooLarge: true };

    const result = diffTexts(before.text, after.text);
    if (!result) return { ...base, isBinary: false, tooLarge: true };
    return { ...base, ...result, isBinary: false, tooLarge: false };
  }

  private async readSide(project: string, repo: string, objectId?: string): Promise<Side> {
    if (!objectId) return EMPTY_SIDE;
    const { bytes, truncated } = await readCapped(
      await this.gateway.openBlob(project, repo, objectId),
      MAX_DIFF_BYTES,
    );
    if (looksBinary(bytes)) return { text: '', isBinary: true, tooLarge: false };
    if (truncated) return { text: '', isBinary: false, tooLarge: true };
    return { text: bytes.toString('utf8'), isBinary: false, tooLarge: false };
  }
}
