import { describe, expect, it } from 'vitest';
import type { RawTimelineRecord } from '../raw-types';
import { buildTimeline } from './timeline';

describe('buildTimeline', () => {
  const rec = (
    overrides: Partial<RawTimelineRecord> & Pick<RawTimelineRecord, 'id' | 'type' | 'name'>,
  ): RawTimelineRecord => ({
    state: 'completed',
    result: 'succeeded',
    order: 1,
    ...overrides,
  });

  it('nests tasks under jobs under stages and orders by the order field', () => {
    const timeline = buildTimeline(1, [
      rec({ id: 't2', parentId: 'j1', type: 'Task', name: 'Test', order: 2, log: { id: 12 } }),
      rec({ id: 't1', parentId: 'j1', type: 'Task', name: 'Build', order: 1, log: { id: 11 } }),
      rec({ id: 'j1', parentId: 'p1', type: 'Job', name: 'Build job', order: 1 }),
      rec({ id: 'p1', parentId: 's1', type: 'Phase', name: 'Build job', order: 1 }),
      rec({ id: 's1', type: 'Stage', name: 'Build', identifier: 'build', order: 1 }),
    ]);

    expect(timeline.stages).toHaveLength(1);
    const [stage] = timeline.stages;
    expect(stage?.identifier).toBe('build');
    // The single-job phase collapses into its job.
    const [job] = stage?.children ?? [];
    expect(job?.type).toBe('Job');
    expect(job?.children.map((task) => task.name)).toEqual(['Build', 'Test']);
    expect(job?.children[0]?.logId).toBe(11);
  });

  it('keeps a phase that holds several jobs', () => {
    const timeline = buildTimeline(1, [
      rec({ id: 's', type: 'Stage', name: 'S' }),
      rec({ id: 'p', parentId: 's', type: 'Phase', name: 'Matrix' }),
      rec({ id: 'a', parentId: 'p', type: 'Job', name: 'A', order: 1 }),
      rec({ id: 'b', parentId: 'p', type: 'Job', name: 'B', order: 2 }),
    ]);
    expect(timeline.stages[0]?.children[0]).toMatchObject({ type: 'Phase', name: 'Matrix' });
    expect(timeline.stages[0]?.children[0]?.children).toHaveLength(2);
  });

  it('maps node states and keeps only error and warning issues', () => {
    const timeline = buildTimeline(1, [
      rec({ id: 'a', type: 'Job', name: 'pending', state: 'pending', result: null }),
      rec({ id: 'b', type: 'Job', name: 'running', state: 'inProgress', result: null }),
      rec({ id: 'c', type: 'Job', name: 'skipped', result: 'skipped' }),
      rec({
        id: 'd',
        type: 'Job',
        name: 'failed',
        result: 'failed',
        issues: [
          { type: 'error', message: 'boom' },
          { type: 'warning', message: 'hmm' },
          { type: 'info', message: 'ignore me' },
        ],
      }),
    ]);
    const byName = Object.fromEntries(timeline.ungrouped.map((node) => [node.name, node]));
    expect(byName.pending?.status).toBe('pending');
    expect(byName.running?.status).toBe('running');
    expect(byName.skipped?.status).toBe('skipped');
    expect(byName.failed?.status).toBe('failed');
    expect(byName.failed?.issues.map((issue) => issue.type)).toEqual(['error', 'warning']);
  });

  it('classifies checkpoint records and puts non-stage roots in ungrouped', () => {
    const timeline = buildTimeline(1, [
      rec({ id: 'c', type: 'Checkpoint.Approval', name: 'Approval' }),
    ]);
    expect(timeline.stages).toEqual([]);
    expect(timeline.ungrouped[0]?.type).toBe('Checkpoint');
  });
});
