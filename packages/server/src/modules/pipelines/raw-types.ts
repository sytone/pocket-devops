import type { RawIdentity } from '../../core/mapping';

export interface RawBuildRepository {
  id?: string;
  name?: string;
  type?: string;
  defaultBranch?: string;
}

export interface RawBuild {
  id: number;
  buildNumber: string;
  status?: string;
  result?: string;
  reason?: string;
  sourceBranch?: string;
  sourceVersion?: string;
  requestedFor?: RawIdentity;
  queueTime?: string;
  startTime?: string;
  finishTime?: string;
  definition?: { id: number; name: string; path?: string };
  tags?: string[];
  triggerInfo?: Record<string, string>;
  /** A JSON-encoded object. */
  parameters?: string;
  templateParameters?: Record<string, string>;
  validationResults?: { result: string; message: string }[];
  queue?: { pool?: { name?: string } };
  repository?: RawBuildRepository;
}

export interface RawBuildDefinition {
  id: number;
  name: string;
  path?: string;
  queueStatus?: string;
  process?: { type?: number; yamlFilename?: string };
  repository?: RawBuildRepository;
  latestBuild?: RawBuild;
}

export interface RawTimelineIssue {
  type: string;
  message: string;
  category?: string;
}

export interface RawTimelineRecord {
  id: string;
  parentId?: string | null;
  type: string;
  name: string;
  state?: string;
  result?: string | null;
  order?: number;
  startTime?: string | null;
  finishTime?: string | null;
  workerName?: string | null;
  attempt?: number;
  identifier?: string | null;
  log?: { id: number } | null;
  issues?: RawTimelineIssue[] | null;
}

export interface RawTimeline {
  records?: RawTimelineRecord[];
}

export interface RawBuildLog {
  id: number;
  lineCount?: number;
  createdOn?: string;
}

export interface RawArtifact {
  id: number;
  name: string;
  resource: {
    type?: string;
    properties?: { artifactsize?: string };
  };
}

export interface RawBuildChange {
  id: string;
  message?: string;
  author?: { displayName?: string };
  timestamp?: string;
}

export interface RawTestRun {
  id: number;
  name: string;
  state?: string;
  totalTests?: number;
  passedTests?: number;
  incompleteTests?: number;
  notApplicableTests?: number;
  webAccessUrl?: string;
}
