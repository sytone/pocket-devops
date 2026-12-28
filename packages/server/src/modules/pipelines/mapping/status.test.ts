import { describe, expect, it } from 'vitest';
import { mapRunReason, mapRunStatus } from './status';

describe('mapRunStatus', () => {
  it.each([
    ['notStarted', undefined, 'queued'],
    ['postponed', undefined, 'queued'],
    ['inProgress', undefined, 'running'],
    ['cancelling', undefined, 'canceling'],
    ['completed', 'succeeded', 'succeeded'],
    ['completed', 'partiallySucceeded', 'partiallySucceeded'],
    ['completed', 'failed', 'failed'],
    ['completed', 'canceled', 'canceled'],
    ['completed', undefined, 'unknown'],
    ['mystery', 'succeeded', 'unknown'],
  ] as const)('%s + %s → %s', (status, result, expected) => {
    expect(mapRunStatus(status, result)).toBe(expected);
  });
});

describe('mapRunReason', () => {
  it('groups CI variants and scheduled runs', () => {
    expect(mapRunReason('batchedCI')).toBe('ci');
    expect(mapRunReason('scheduleForced')).toBe('schedule');
    expect(mapRunReason('buildCompletion')).toBe('resourceTrigger');
    expect(mapRunReason('somethingNew')).toBe('other');
  });
});
