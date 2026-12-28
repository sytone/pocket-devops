import type { RunTimeline } from '@pocket/shared';
import { describe, expect, it } from 'vitest';
import { makeNode } from '../testing';
import { adjacentFailedSteps, failedSteps, rollUpIssues, slowSteps, splitIssues } from './issues';

const error = (message: string) => ({ type: 'error' as const, message });
const warning = (message: string) => ({ type: 'warning' as const, message });

function sample(): RunTimeline {
  const build = makeNode({
    name: 'Build',
    status: 'failed',
    logId: 11,
    issues: [error('Command failed')],
    durationMs: 90_000,
  });
  const lint = makeNode({
    name: 'Lint',
    status: 'succeeded',
    logId: 12,
    issues: [warning('Unused variable')],
    durationMs: 5_000,
  });
  const test = makeNode({
    name: 'Test',
    status: 'failed',
    logId: 13,
    issues: [error('2 tests failed'), error('2 tests failed')],
    durationMs: 200_000,
  });
  const job = makeNode({
    type: 'Job',
    name: 'Linux job',
    status: 'failed',
    logId: 10,
    issues: [error('Command failed'), warning('Job warning')],
    children: [build, lint, test],
  });
  const stage = makeNode({
    type: 'Stage',
    name: 'CI',
    status: 'failed',
    identifier: 'ci',
    children: [job],
  });
  return { runId: 1, stages: [stage], ungrouped: [] };
}

describe('rollUpIssues', () => {
  it('keeps the most specific source and drops the repeat on the parent job', () => {
    const issues = rollUpIssues(sample());
    expect(issues.filter((i) => i.message === 'Command failed')).toHaveLength(1);
    expect(issues.find((i) => i.message === 'Command failed')).toMatchObject({
      nodeName: 'Build',
      logId: 11,
    });
  });

  it('collapses an identical message repeated on one step', () => {
    expect(rollUpIssues(sample()).filter((i) => i.message === '2 tests failed')).toHaveLength(1);
  });

  it('lists errors before warnings', () => {
    const types = rollUpIssues(sample()).map((i) => i.type);
    expect(types).toEqual([...types].sort((a, b) => (a === b ? 0 : a === 'error' ? -1 : 1)));
  });

  it('describes where the issue happened and falls back to the parent log', () => {
    const jobWarning = rollUpIssues(sample()).find((i) => i.message === 'Job warning');
    expect(jobWarning).toMatchObject({ nodeName: 'Linux job', context: 'CI', logId: 10 });
    const lintWarning = rollUpIssues(sample()).find((i) => i.message === 'Unused variable');
    expect(lintWarning?.context).toBe('CI › Linux job');
  });

  it('uses the parent log when a step has none', () => {
    const task = makeNode({ name: 'No log', issues: [error('Boom')] });
    const job = makeNode({ type: 'Job', logId: 99, children: [task] });
    const [issue] = rollUpIssues({ runId: 1, stages: [], ungrouped: [job] });
    expect(issue?.logId).toBe(99);
  });

  it('splits into errors and warnings', () => {
    const { errors, warnings } = splitIssues(rollUpIssues(sample()));
    expect(errors).toHaveLength(2);
    expect(warnings).toHaveLength(2);
  });
});

describe('failedSteps', () => {
  it('returns failed tasks with a log, in run order', () => {
    expect(failedSteps(sample()).map((s) => s.node.name)).toEqual(['Build', 'Test']);
  });

  it('counts a failed job that has no tasks', () => {
    const job = makeNode({ type: 'Job', name: 'Agent lost', status: 'failed', logId: 5 });
    expect(failedSteps({ runId: 1, stages: [], ungrouped: [job] }).map((s) => s.node.name)).toEqual(
      ['Agent lost'],
    );
  });

  it('is empty without a timeline', () => {
    expect(failedSteps(undefined)).toEqual([]);
  });
});

describe('adjacentFailedSteps', () => {
  const steps = failedSteps(sample());

  it('finds neighbours around a failed step', () => {
    expect(adjacentFailedSteps(steps, 11)).toMatchObject({
      previous: undefined,
      next: { logId: 13 },
      index: 0,
    });
    expect(adjacentFailedSteps(steps, 13)).toMatchObject({
      previous: { logId: 11 },
      next: undefined,
      index: 1,
    });
  });

  it('offers the first failure from a step that did not fail', () => {
    expect(adjacentFailedSteps(steps, 12)).toMatchObject({ next: { logId: 11 }, index: -1 });
  });
});

describe('slowSteps', () => {
  it('returns the slowest tasks above the threshold, slowest first', () => {
    expect(slowSteps(sample()).map((s) => s.node.name)).toEqual(['Test', 'Build']);
    expect(slowSteps(sample(), 1)).toHaveLength(1);
  });
});
