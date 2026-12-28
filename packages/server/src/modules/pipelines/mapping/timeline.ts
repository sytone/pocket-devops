import type { RunTimeline, TimelineIssue, TimelineNode, TimelineNodeType } from '@pocket/shared';
import type { RawTimelineIssue, RawTimelineRecord } from '../raw-types';
import { durationBetween } from './runs';
import { mapResult } from './status';

function mapNodeType(raw: string): TimelineNodeType {
  if (raw === 'Stage' || raw === 'Phase' || raw === 'Job' || raw === 'Task') return raw;
  return raw.startsWith('Checkpoint') ? 'Checkpoint' : 'Other';
}

function mapNodeStatus(state?: string, result?: string | null): TimelineNode['status'] {
  if (state === 'pending') return 'pending';
  if (state === 'inProgress') return 'running';
  if (result === 'skipped') return 'skipped';
  return mapResult(result) ?? 'unknown';
}

function mapIssue(raw: RawTimelineIssue): TimelineIssue | undefined {
  if (raw.type !== 'error' && raw.type !== 'warning') return undefined;
  return { type: raw.type, message: raw.message, category: raw.category };
}

function toNode(raw: RawTimelineRecord): TimelineNode {
  return {
    id: raw.id,
    parentId: raw.parentId ?? undefined,
    type: mapNodeType(raw.type),
    name: raw.name,
    status: mapNodeStatus(raw.state, raw.result),
    startTime: raw.startTime ?? undefined,
    finishTime: raw.finishTime ?? undefined,
    durationMs: durationBetween(raw.startTime, raw.finishTime),
    logId: raw.log?.id,
    workerName: raw.workerName ?? undefined,
    attempt: raw.attempt ?? 1,
    identifier: raw.identifier ?? undefined,
    issues: (raw.issues ?? [])
      .map(mapIssue)
      .filter((issue): issue is TimelineIssue => issue !== undefined),
    children: [],
  };
}

/**
 * ADO emits Stage → Phase → Job → Task. A phase with a single job is the same thing to a
 * person, so the job takes its place (keeping the stage-visible name and identifier).
 */
function collapsePhase(node: TimelineNode): TimelineNode {
  const [only] = node.children;
  if (node.type !== 'Phase' || node.children.length !== 1 || only?.type !== 'Job') return node;
  return {
    ...only,
    name: node.name || only.name,
    parentId: node.parentId,
    identifier: node.identifier ?? only.identifier,
  };
}

export function buildTimeline(runId: number, records: RawTimelineRecord[]): RunTimeline {
  const nodes = new Map(records.map((record) => [record.id, toNode(record)] as const));
  const order = new Map(records.map((record) => [record.id, record.order ?? 0] as const));
  const roots: TimelineNode[] = [];

  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    (parent ? parent.children : roots).push(node);
  }

  const arrange = (list: TimelineNode[]): TimelineNode[] =>
    [...list]
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
      .map((node) => {
        node.children = arrange(node.children);
        return collapsePhase(node);
      });

  const arranged = arrange(roots);
  return {
    runId,
    stages: arranged.filter((node) => node.type === 'Stage'),
    ungrouped: arranged.filter((node) => node.type !== 'Stage'),
  };
}
