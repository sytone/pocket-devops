import type { RunTimeline, TimelineNode } from '@pocket/shared';
import { flattenNodes } from './timeline';

export interface RolledIssue {
  /** Unique per node + message, safe as a React key. */
  key: string;
  type: 'error' | 'warning';
  message: string;
  category?: string;
  nodeId: string;
  nodeName: string;
  /** Where it happened, e.g. "Build › Linux job". */
  context: string;
  /** Log to open: the step's own, or the nearest ancestor's. */
  logId?: number;
}

interface Walked {
  issues: RolledIssue[];
  seen: Set<string>;
}

const messageKey = (type: string, message: string) => `${type}\u0000${message.trim()}`;
const CONTAINERS = new Set(['Stage', 'Phase', 'Job']);

function walk(node: TimelineNode, ancestors: TimelineNode[]): Walked {
  const lineage = [...ancestors, node];
  const children = node.children.map((child) => walk(child, lineage));
  const seen = new Set(children.flatMap((c) => [...c.seen]));

  // A job or stage often repeats what its steps already reported; keep only the most specific occurrence.
  const logId = [...lineage].reverse().find((n) => n.logId !== undefined)?.logId;
  const context = ancestors
    .filter((n) => CONTAINERS.has(n.type))
    .map((n) => n.name)
    .join(' › ');
  const own: RolledIssue[] = [];
  for (const issue of node.issues) {
    const k = messageKey(issue.type, issue.message);
    if (seen.has(k)) continue;
    seen.add(k);
    own.push({
      key: `${node.id}:${k}`,
      type: issue.type,
      message: issue.message.trim(),
      category: issue.category,
      nodeId: node.id,
      nodeName: node.name,
      context,
      logId,
    });
  }
  return { issues: [...own, ...children.flatMap((c) => c.issues)], seen };
}

/** Every error and warning in the run, most specific source only, errors before warnings. */
export function rollUpIssues(timeline: RunTimeline): RolledIssue[] {
  const all = [...timeline.stages, ...timeline.ungrouped].flatMap((root) => walk(root, []).issues);
  return [...all.filter((i) => i.type === 'error'), ...all.filter((i) => i.type === 'warning')];
}

export function splitIssues(issues: readonly RolledIssue[]): {
  errors: RolledIssue[];
  warnings: RolledIssue[];
} {
  return {
    errors: issues.filter((i) => i.type === 'error'),
    warnings: issues.filter((i) => i.type === 'warning'),
  };
}

/** A step is a task, or a job that has no tasks of its own to look into. */
const isStep = (node: TimelineNode): boolean =>
  node.type === 'Task' || (node.type === 'Job' && !node.children.some((c) => c.type === 'Task'));

export interface StepRef {
  node: TimelineNode;
  logId: number;
}

const withLog = (node: TimelineNode): node is TimelineNode & { logId: number } =>
  node.logId !== undefined;

/** Failed steps that have a log, in run order. Drives the "next failed step" shortcut. */
export function failedSteps(timeline: RunTimeline | undefined): StepRef[] {
  if (!timeline) return [];
  return flattenNodes(timeline)
    .filter((node) => isStep(node) && node.status === 'failed')
    .filter(withLog)
    .map((node) => ({ node, logId: node.logId }));
}

/** The slowest finished steps, to see where the time went. */
export function slowSteps(timeline: RunTimeline | undefined, limit = 3, minMs = 60_000): StepRef[] {
  if (!timeline) return [];
  return flattenNodes(timeline)
    .filter((node) => node.type === 'Task' && (node.durationMs ?? 0) >= minMs)
    .filter(withLog)
    .sort((a, b) => (b.durationMs ?? 0) - (a.durationMs ?? 0))
    .slice(0, limit)
    .map((node) => ({ node, logId: node.logId }));
}

/** Previous and next failed step around the given log, wrapping neither way. */
export function adjacentFailedSteps(
  steps: readonly StepRef[],
  logId: number,
): { previous?: StepRef; next?: StepRef; index: number } {
  const index = steps.findIndex((s) => s.logId === logId);
  if (index === -1) return { previous: undefined, next: steps[0], index };
  return { previous: steps[index - 1], next: steps[index + 1], index };
}
