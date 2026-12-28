import type { IdentityRef, RepoRef } from './common';

/** Single normalised lifecycle value derived from ADO's status + result pair. */
export type RunStatus =
  | 'queued'
  | 'running'
  | 'canceling'
  | 'succeeded'
  | 'partiallySucceeded'
  | 'failed'
  | 'canceled'
  | 'unknown';

export type RunReason = 'manual' | 'ci' | 'pullRequest' | 'schedule' | 'resourceTrigger' | 'other';

export interface PipelineSummary {
  id: number;
  name: string;
  /** Backslash separated folder, "\\" for root. */
  folder: string;
  kind: 'yaml' | 'classic';
  queueStatus: 'enabled' | 'paused' | 'disabled';
  repo?: RepoRef;
  defaultBranch?: string;
  yamlPath?: string;
  latestRun?: RunSummary;
  webUrl: string;
}

export interface RunSummary {
  id: number;
  buildNumber: string;
  pipeline: { id: number; name: string; folder: string };
  status: RunStatus;
  reason: RunReason;
  /** Short branch name or "refs/pull/…" label. */
  branch: string;
  sourceVersion?: string;
  requestedFor?: IdentityRef;
  queueTime?: string;
  startTime?: string;
  finishTime?: string;
  durationMs?: number;
  pullRequestId?: number;
  tags: string[];
  webUrl: string;
}

export interface RunValidationResult {
  result: string;
  message: string;
}

export interface RunDetail extends RunSummary {
  repo?: RepoRef;
  sourceVersionMessage?: string;
  triggerMessage?: string;
  poolName?: string;
  parameters: Record<string, string>;
  templateParameters: Record<string, string>;
  validationResults: RunValidationResult[];
  /** Whether the user may cancel the run now. */
  canCancel: boolean;
}

export type TimelineNodeType = 'Stage' | 'Phase' | 'Job' | 'Task' | 'Checkpoint' | 'Other';

export interface TimelineIssue {
  type: 'error' | 'warning';
  message: string;
  category?: string;
}

export interface TimelineNode {
  id: string;
  parentId?: string;
  type: TimelineNodeType;
  name: string;
  status: RunStatus | 'pending' | 'skipped';
  startTime?: string;
  finishTime?: string;
  durationMs?: number;
  logId?: number;
  workerName?: string;
  attempt: number;
  /** Stage identifier used to retry a stage. */
  identifier?: string;
  issues: TimelineIssue[];
  children: TimelineNode[];
}

export interface RunTimeline {
  runId: number;
  stages: TimelineNode[];
  /** Nodes outside any stage (classic builds, orphans). */
  ungrouped: TimelineNode[];
}

export interface LogInfo {
  id: number;
  lineCount: number;
  createdOn?: string;
}

export interface LogChunk {
  logId: number;
  startLine: number;
  endLine: number;
  totalLines: number;
  lines: string[];
  hasMore: boolean;
}

export interface BuildArtifact {
  id: number;
  name: string;
  kind: string;
  sizeBytes?: number;
  downloadable: boolean;
}

export interface BuildChange {
  id: string;
  message: string;
  author?: string;
  timestamp?: string;
  webUrl?: string;
}

export interface TestRunSummary {
  id: number;
  name: string;
  state: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  otherTests: number;
  webUrl?: string;
}

export interface TestSummary {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  otherTests: number;
  runs: TestRunSummary[];
}

export interface BranchOption {
  name: string;
  isDefault: boolean;
}
