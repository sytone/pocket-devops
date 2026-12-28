import type { RunTimeline, TimelineNode } from '@pocket/shared';
import { isActiveStatus } from './status';

/** A job with its steps. `group` names the parent phase when a phase holds several jobs (matrix legs). */
export interface JobView {
  node: TimelineNode;
  tasks: TimelineNode[];
  group?: string;
}

export interface StageView {
  /** Stable key for expansion state. */
  id: string;
  title: string;
  /** Absent for the synthetic "Other steps" section. */
  node?: TimelineNode;
  /** Approvals and checks gating the stage. */
  checkpoint?: TimelineNode;
  jobs: JobView[];
}

export const OTHER_STEPS_ID = 'other-steps';

const steps = (node: TimelineNode): TimelineNode[] =>
  node.children.filter((child) => child.type !== 'Checkpoint');

function toJobs(children: TimelineNode[]): { jobs: JobView[]; checkpoint?: TimelineNode } {
  const jobs: JobView[] = [];
  let checkpoint: TimelineNode | undefined;
  for (const child of children) {
    if (child.type === 'Checkpoint') {
      checkpoint ??= child;
    } else if (child.type === 'Phase') {
      const inner = child.children.filter((c) => c.type === 'Job');
      if (inner.length === 0) jobs.push({ node: child, tasks: steps(child) });
      for (const job of inner) jobs.push({ node: job, tasks: steps(job), group: child.name });
    } else {
      jobs.push({ node: child, tasks: child.type === 'Job' ? steps(child) : [] });
    }
  }
  return { jobs, checkpoint };
}

/** Reshapes the server timeline into Stage → Job → Task views the UI can render directly. */
export function buildStageViews(timeline: RunTimeline): StageView[] {
  const views: StageView[] = timeline.stages.map((stage) => ({
    id: stage.id,
    title: stage.name,
    node: stage,
    ...toJobs(stage.children),
  }));
  const loose = toJobs(timeline.ungrouped);
  if (loose.jobs.length > 0) views.push({ id: OTHER_STEPS_ID, title: 'Other steps', ...loose });
  return views;
}

export function flattenNodes(timeline: RunTimeline): TimelineNode[] {
  const out: TimelineNode[] = [];
  const visit = (node: TimelineNode) => {
    out.push(node);
    node.children.forEach(visit);
  };
  [...timeline.stages, ...timeline.ungrouped].forEach(visit);
  return out;
}

export const findNodeByLogId = (
  timeline: RunTimeline | undefined,
  logId: number,
): TimelineNode | undefined =>
  timeline ? flattenNodes(timeline).find((node) => node.logId === logId) : undefined;

/** Stable partition: failed items first, everything else keeps its order. */
export function failedFirst<T>(items: readonly T[], isFailed: (item: T) => boolean): T[] {
  return [...items.filter(isFailed), ...items.filter((item) => !isFailed(item))];
}

const needsAttention = (node: TimelineNode): boolean =>
  node.status === 'failed' || node.status === 'partiallySucceeded' || isActiveStatus(node.status);

/** Stages worth opening straight away: failed ones, and whatever is running now. A lone stage always opens. */
export function defaultExpandedIds(views: readonly StageView[]): Set<string> {
  const open = new Set(views.filter((v) => v.node && needsAttention(v.node)).map((v) => v.id));
  if (views.length === 1 && views[0]) open.add(views[0].id);
  return open;
}

/** Jobs open by default when they failed or are running, so the culprit step is visible. */
export function defaultJobOpen(job: JobView): boolean {
  return needsAttention(job.node) && job.tasks.length > 0;
}

/** A failed stage that can be retried (needs the stage identifier). */
export const canRetryStage = (
  node: TimelineNode | undefined,
): node is TimelineNode & { identifier: string } =>
  node?.type === 'Stage' && node.status === 'failed' && Boolean(node.identifier);

/** Elapsed time of a step: the server's duration once finished, ticking against `now` while it runs. */
export function nodeElapsedMs(node: TimelineNode, now: number): number | undefined {
  if (!isActiveStatus(node.status)) return node.durationMs;
  const start = node.startTime ? Date.parse(node.startTime) : Number.NaN;
  return Number.isFinite(start) ? Math.max(0, now - start) : undefined;
}

/** Whether anything in the timeline is still moving, even if the run itself looks finished. */
export const hasActiveNode = (timeline: RunTimeline | undefined): boolean =>
  timeline ? flattenNodes(timeline).some((node) => isActiveStatus(node.status)) : false;
