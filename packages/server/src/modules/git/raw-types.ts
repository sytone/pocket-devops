import type { RawIdentity } from '../../core/mapping';

export interface RawRepository {
  id: string;
  name: string;
  defaultBranch?: string;
  size?: number;
  isDisabled?: boolean;
  isFork?: boolean;
  remoteUrl?: string;
  sshUrl?: string;
  project: { id: string; name: string };
}

export interface RawRef {
  name: string;
  objectId: string;
  creator?: RawIdentity;
  isLocked?: boolean;
}

export interface RawGitUser {
  name?: string;
  email?: string;
  date?: string;
  imageUrl?: string;
}

export interface RawCommit {
  commitId: string;
  author?: RawGitUser;
  committer?: RawGitUser;
  comment?: string;
  parents?: string[];
  remoteUrl?: string;
}

export interface RawBranchStat {
  commit: RawCommit;
  name: string;
  aheadCount: number;
  behindCount: number;
  isBaseVersion?: boolean;
}

export interface RawGitItem {
  objectId: string;
  originalObjectId?: string;
  gitObjectType?: string;
  commitId?: string;
  path: string;
  isFolder?: boolean;
  size?: number;
}

export interface RawGitChange {
  /** Pull request iterations send deleted files with `path: null`, no `objectId` and only `originalPath`. */
  item: Omit<RawGitItem, 'path' | 'objectId'> & { path?: string | null; objectId?: string };
  changeType: string;
  originalPath?: string;
  sourceServerItem?: string;
}

export interface RawChangeList {
  changes?: RawGitChange[];
  allChangesIncluded?: boolean;
  /** Totals per change type; only the commit changes API sends it. */
  changeCounts?: Record<string, number>;
  aheadCount?: number;
  behindCount?: number;
}
