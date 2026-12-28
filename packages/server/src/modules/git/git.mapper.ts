import type {
  ChangeType,
  CommitSummary,
  FileChange,
  GitUser,
  RefInfo,
  RepoSummary,
  TreeEntry,
} from '@pocket/shared';
import type { WebLinks } from '../../core/http/web-links';
import { mapIdentity, shortRefName } from '../../core/mapping';
import type { DiffInput } from './git-diff.service';
import type {
  RawBranchStat,
  RawCommit,
  RawGitChange,
  RawGitItem,
  RawGitUser,
  RawRef,
  RawRepository,
} from './raw-types';

export function mapRepo(raw: RawRepository, project: string, links: WebLinks): RepoSummary {
  return {
    id: raw.id,
    name: raw.name,
    defaultBranch: raw.defaultBranch ? shortRefName(raw.defaultBranch) : undefined,
    size: raw.size,
    isDisabled: raw.isDisabled === true,
    isFork: raw.isFork === true,
    webUrl: links.repo(project, raw.name),
  };
}

function mapGitUser(raw: RawGitUser | undefined): GitUser {
  return { name: raw?.name ?? 'Unknown', email: raw?.email, date: raw?.date ?? '' };
}

export function mapCommit(
  raw: RawCommit,
  repo: string,
  project: string,
  links: WebLinks,
): CommitSummary {
  const message = raw.comment ?? '';
  return {
    id: raw.commitId,
    shortId: raw.commitId.slice(0, 8),
    title: message.split('\n', 1)[0] ?? '',
    message,
    author: mapGitUser(raw.author),
    committer: raw.committer ? mapGitUser(raw.committer) : undefined,
    parents: raw.parents ?? [],
    webUrl: links.commit(project, repo, raw.commitId),
  };
}

/** ADO change types can be combined, e.g. "edit, rename". */
export function mapChangeType(raw: string | undefined): ChangeType {
  const value = (raw ?? '').toLowerCase();
  if (value.includes('rename')) return 'rename';
  if (value.includes('delete')) return 'delete';
  if (value.includes('add')) return 'add';
  if (value.includes('edit')) return 'edit';
  return 'other';
}

const usablePath = (path: string | null | undefined): path is string =>
  typeof path === 'string' && path.trim() !== '';

/**
 * The repository path a change is about: the item's own (new) path, so a rename keeps its new name, or for
 * deletions Azure DevOps reports with `item.path: null`, the path the file had. Undefined when there is no
 * usable path at all; such an entry is never offered as a file or matched by a lookup.
 */
export function changePath(raw: RawGitChange): string | undefined {
  return [raw.item.path, raw.originalPath, raw.sourceServerItem].find(usablePath);
}

/** The change whose path satisfies `matches`, with that path; entries without a usable path never match. */
export function findChange<T extends RawGitChange>(
  raws: readonly T[],
  matches: (path: string) => boolean,
): { change: T; path: string } | undefined {
  for (const change of raws) {
    const path = changePath(change);
    if (path !== undefined && matches(path)) return { change, path };
  }
  return undefined;
}

/** A change as listed, or undefined when it has no usable path. */
export function mapChange(raw: RawGitChange): FileChange | undefined {
  const path = changePath(raw);
  if (path === undefined) return undefined;
  return {
    path,
    originalPath: raw.originalPath ?? raw.sourceServerItem,
    changeType: mapChangeType(raw.changeType),
    isFolder: raw.item.isFolder === true || raw.item.gitObjectType === 'tree',
  };
}

/** Files (not folders) in a change list, leaving out entries without a usable path. */
export function mapFileChanges(raws: readonly RawGitChange[]): FileChange[] {
  return raws.flatMap((raw) => {
    const change = mapChange(raw);
    return change && !change.isFolder ? [change] : [];
  });
}

/** Which two blobs to compare for a change at `path` (from {@link findChange}). Shared by commit, compare and pull request views. */
export function toDiffInput(raw: RawGitChange, path: string): DiffInput {
  const changeType = mapChangeType(raw.changeType);
  const { item } = raw;
  return {
    path,
    originalPath: raw.originalPath ?? raw.sourceServerItem,
    changeType,
    // For deletions ADO may report the removed blob as the item itself.
    oldObjectId:
      changeType === 'add'
        ? undefined
        : (item.originalObjectId ?? (changeType === 'delete' ? item.objectId : undefined)),
    newObjectId: changeType === 'delete' ? undefined : item.objectId,
  };
}

export function mapTreeEntry(raw: RawGitItem): TreeEntry {
  const isFolder = raw.isFolder === true || raw.gitObjectType === 'tree';
  return {
    name: raw.path.split('/').filter(Boolean).pop() ?? '/',
    path: raw.path,
    isFolder,
    size: raw.size,
    objectId: raw.objectId,
  };
}

export function mapRef(raw: RawRef, defaultBranch?: string): RefInfo {
  const name = shortRefName(raw.name);
  return {
    name,
    fullName: raw.name,
    objectId: raw.objectId,
    isDefault: defaultBranch !== undefined && name === defaultBranch,
    isLocked: raw.isLocked,
    creator: mapIdentity(raw.creator),
  };
}

export function applyBranchStat(ref: RefInfo, stat: RawBranchStat): RefInfo {
  return {
    ...ref,
    aheadCount: stat.aheadCount,
    behindCount: stat.behindCount,
    lastCommitDate: stat.commit.committer?.date ?? stat.commit.author?.date,
    lastCommitMessage: (stat.commit.comment ?? '').split('\n', 1)[0],
    lastCommitAuthor: stat.commit.author?.name,
  };
}

/** Folders first, then files, each alphabetically (case-insensitive). */
export function sortTree(entries: TreeEntry[]): TreeEntry[] {
  return [...entries].sort(
    (a, b) =>
      Number(b.isFolder) - Number(a.isFolder) ||
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
}
