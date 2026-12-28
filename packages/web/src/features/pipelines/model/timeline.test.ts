import type { RunTimeline } from '@pocket/shared';
import { describe, expect, it } from 'vitest';
import { makeNode } from '../testing';
import {
  OTHER_STEPS_ID,
  buildStageViews,
  canRetryStage,
  defaultExpandedIds,
  defaultJobOpen,
  failedFirst,
  findNodeByLogId,
  hasActiveNode,
  nodeElapsedMs,
} from './timeline';

const task = (
  name: string,
  status: 'succeeded' | 'failed' | 'skipped' = 'succeeded',
  logId?: number,
) => makeNode({ name, status, logId });

function timeline(): RunTimeline {
  const build = makeNode({
    type: 'Stage',
    name: 'Build',
    status: 'succeeded',
    identifier: 'build',
    children: [
      makeNode({ type: 'Checkpoint', name: 'Checkpoint' }),
      makeNode({
        type: 'Job',
        name: 'Compile',
        logId: 1,
        children: [task('Init', 'succeeded', 2), task('Compile', 'succeeded', 3)],
      }),
    ],
  });
  const deploy = makeNode({
    type: 'Stage',
    name: 'Deploy',
    status: 'failed',
    identifier: 'deploy',
    children: [
      makeNode({
        type: 'Phase',
        name: 'Regions',
        children: [
          makeNode({ type: 'Job', name: 'East', status: 'succeeded', children: [task('Push')] }),
          makeNode({
            type: 'Job',
            name: 'West',
            status: 'failed',
            children: [task('Push', 'failed', 9), task('Verify', 'skipped')],
          }),
        ],
      }),
    ],
  });
  const finalize = makeNode({ type: 'Job', name: 'Finalize build', children: [task('Report')] });
  return { runId: 5, stages: [build, deploy], ungrouped: [finalize] };
}

describe('buildStageViews', () => {
  const views = buildStageViews(timeline());

  it('creates a view per stage plus one for loose steps', () => {
    expect(views.map((v) => v.title)).toEqual(['Build', 'Deploy', 'Other steps']);
    expect(views.at(-1)?.id).toBe(OTHER_STEPS_ID);
    expect(views.at(-1)?.node).toBeUndefined();
  });

  it('pulls checkpoints out of the job list', () => {
    expect(views[0]?.checkpoint?.type).toBe('Checkpoint');
    expect(views[0]?.jobs.map((j) => j.node.name)).toEqual(['Compile']);
  });

  it('flattens multi-job phases and remembers the group', () => {
    expect(views[1]?.jobs.map((j) => [j.node.name, j.group])).toEqual([
      ['East', 'Regions'],
      ['West', 'Regions'],
    ]);
  });

  it('keeps tasks under their job', () => {
    expect(views[0]?.jobs[0]?.tasks.map((t) => t.name)).toEqual(['Init', 'Compile']);
  });

  it('omits the loose section when there is nothing outside a stage', () => {
    expect(buildStageViews({ ...timeline(), ungrouped: [] })).toHaveLength(2);
  });
});

describe('expansion defaults', () => {
  it('opens failed stages and the lone stage', () => {
    const views = buildStageViews(timeline());
    expect([...defaultExpandedIds(views)]).toEqual([views[1]?.id]);
    const only = buildStageViews({
      runId: 1,
      stages: [makeNode({ type: 'Stage', status: 'succeeded' })],
      ungrouped: [],
    });
    expect(defaultExpandedIds(only).size).toBe(1);
  });

  it('opens failed jobs only when they have tasks', () => {
    const [, deploy] = buildStageViews(timeline());
    expect(deploy?.jobs.map(defaultJobOpen)).toEqual([false, true]);
  });
});

describe('failedFirst', () => {
  it('moves failures to the front without reordering the rest', () => {
    expect(failedFirst(['a', 'F1', 'b', 'F2'], (s) => s.startsWith('F'))).toEqual([
      'F1',
      'F2',
      'a',
      'b',
    ]);
  });
});

describe('canRetryStage', () => {
  it('requires a failed stage with an identifier', () => {
    expect(canRetryStage(makeNode({ type: 'Stage', status: 'failed', identifier: 'ci' }))).toBe(
      true,
    );
    expect(canRetryStage(makeNode({ type: 'Stage', status: 'failed' }))).toBe(false);
    expect(canRetryStage(makeNode({ type: 'Stage', status: 'succeeded', identifier: 'ci' }))).toBe(
      false,
    );
    expect(canRetryStage(makeNode({ type: 'Job', status: 'failed', identifier: 'ci' }))).toBe(
      false,
    );
    expect(canRetryStage(undefined)).toBe(false);
  });
});

describe('lookups', () => {
  it('finds a node by log id anywhere in the tree', () => {
    expect(findNodeByLogId(timeline(), 9)?.name).toBe('Push');
    expect(findNodeByLogId(timeline(), 12345)).toBeUndefined();
    expect(findNodeByLogId(undefined, 1)).toBeUndefined();
  });

  it('detects steps that are still moving', () => {
    expect(hasActiveNode(timeline())).toBe(false);
    const live = {
      runId: 1,
      stages: [makeNode({ children: [makeNode({ status: 'running' })] })],
      ungrouped: [],
    };
    expect(hasActiveNode(live)).toBe(true);
  });
});

describe('nodeElapsedMs', () => {
  it('ticks for running nodes and uses the stored duration otherwise', () => {
    const now = Date.parse('2026-03-01T10:00:20Z');
    expect(
      nodeElapsedMs(makeNode({ status: 'running', startTime: '2026-03-01T10:00:00Z' }), now),
    ).toBe(20_000);
    expect(nodeElapsedMs(makeNode({ status: 'succeeded', durationMs: 1234 }), now)).toBe(1234);
    expect(nodeElapsedMs(makeNode({ status: 'running' }), now)).toBeUndefined();
  });
});
