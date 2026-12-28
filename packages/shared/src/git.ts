import type { IdentityRef, RepoRef } from './common';

export interface RepoSummary {
  id: string;
  name: string;
  /** Short branch name. */
  defaultBranch?: string;
  /** Size in bytes. */
  size?: number;
  isDisabled: boolean;
  isFork: boolean;
  webUrl: string;
}

export interface GitUser {
  name: string;
  email?: string;
  date: string;
  imageUrl?: string;
}

export interface RefInfo {
  /** Short name, e.g. "main". */
  name: string;
  fullName: string;
  objectId: string;
  isDefault: boolean;
  creator?: IdentityRef;
  aheadCount?: number;
  behindCount?: number;
  lastCommitDate?: string;
  lastCommitMessage?: string;
  lastCommitAuthor?: string;
  isLocked?: boolean;
}

export type VersionType = 'branch' | 'tag' | 'commit';

export interface VersionSpec {
  type: VersionType;
  value: string;
}

export interface TreeEntry {
  name: string;
  /** Repo-rooted path beginning with "/". */
  path: string;
  isFolder: boolean;
  size?: number;
  objectId: string;
}

export type FileKind = 'text' | 'markdown' | 'image' | 'binary';

export interface FileContent {
  path: string;
  name: string;
  size: number;
  objectId: string;
  commitId?: string;
  kind: FileKind;
  /** highlight.js language id when known. */
  language?: string;
  content?: string;
  /** True when `content` was cut at the size limit. */
  truncated: boolean;
  /** Same-origin URL that streams the raw bytes. */
  rawUrl: string;
  webUrl: string;
}

export interface CommitSummary {
  id: string;
  shortId: string;
  /** First line of the message. */
  title: string;
  message: string;
  author: GitUser;
  committer?: GitUser;
  parents: string[];
  webUrl: string;
}

export type ChangeType = 'add' | 'edit' | 'delete' | 'rename' | 'other';

export interface FileChange {
  path: string;
  originalPath?: string;
  changeType: ChangeType;
  isFolder: boolean;
}

export interface CommitDetail extends CommitSummary {
  changes: FileChange[];
  /** True when ADO capped the change list. */
  changesTruncated: boolean;
}

export interface DiffLine {
  type: 'add' | 'del' | 'ctx';
  text: string;
  oldNumber?: number;
  newNumber?: number;
}

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface FileDiff {
  path: string;
  originalPath?: string;
  changeType: ChangeType;
  isBinary: boolean;
  tooLarge: boolean;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
}

export interface BranchComparison {
  base: string;
  target: string;
  /** Commits in `target` that `base` lacks. */
  aheadCount: number;
  /** Commits in `base` that `target` lacks. */
  behindCount: number;
  changes: FileChange[];
  changesTruncated: boolean;
}

export interface RepoDetail extends RepoSummary {
  project: RepoRef;
  remoteUrl: string;
  sshUrl?: string;
}
