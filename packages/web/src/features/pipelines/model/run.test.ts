import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api/client';
import { makeRun } from '../testing';
import {
  SERVICE_IDENTITY,
  describeError,
  durationText,
  elapsedMs,
  firstLine,
  isLiveRun,
  isPullRequestRun,
  isScheduledRun,
  queuedForMs,
  rerunBranch,
  rerunPrefill,
  requesterLabel,
  shortSha,
  validationNotices,
} from './run';

const identity = (displayName: string) => ({ id: 'x', displayName, uniqueName: displayName });

describe('scheduled runs', () => {
  it('detects the service identity and the schedule reason', () => {
    expect(
      isScheduledRun(makeRun({ requestedFor: identity(SERVICE_IDENTITY), reason: 'ci' })),
    ).toBe(true);
    expect(isScheduledRun(makeRun({ reason: 'schedule' }))).toBe(true);
    expect(isScheduledRun(makeRun())).toBe(false);
  });

  it('shows "Scheduled" instead of the service identity', () => {
    expect(requesterLabel(makeRun({ requestedFor: identity(SERVICE_IDENTITY) }))).toBe('Scheduled');
    expect(requesterLabel(makeRun())).toBe('Avery Smith');
    expect(requesterLabel(makeRun({ requestedFor: undefined }))).toBe('Unknown');
  });
});

describe('pull request runs', () => {
  it('recognises PR labels and cannot re-queue them as a branch', () => {
    const pr = makeRun({ branch: 'PR 4321', pullRequestId: 4321 });
    expect(isPullRequestRun(pr)).toBe(true);
    expect(rerunBranch(pr)).toBeUndefined();
    expect(rerunBranch(makeRun({ branch: 'dev/avery/fix' }))).toBe('dev/avery/fix');
  });
});

describe('text helpers', () => {
  it('shortens shas and commit messages', () => {
    expect(shortSha('abcdef1234567890')).toBe('abcdef1');
    expect(shortSha(undefined)).toBe('');
    expect(firstLine('Fix the thing\n\nLong body')).toBe('Fix the thing');
    expect(firstLine(undefined)).toBe('');
  });
});

describe('elapsedMs', () => {
  const now = Date.parse('2026-03-01T10:10:30Z');

  it('uses the server duration for finished runs', () => {
    expect(elapsedMs(makeRun(), now)).toBe(300_000);
  });

  it('ticks from the start time for a running run', () => {
    const running = makeRun({
      status: 'running',
      durationMs: undefined,
      startTime: '2026-03-01T10:10:00Z',
    });
    expect(elapsedMs(running, now)).toBe(30_000);
  });

  it('has no elapsed time for a run that has not started', () => {
    expect(
      elapsedMs(makeRun({ status: 'queued', startTime: undefined, durationMs: undefined }), now),
    ).toBeUndefined();
  });

  it('never goes negative when clocks disagree', () => {
    const running = makeRun({ status: 'running', startTime: '2026-03-01T10:11:00Z' });
    expect(elapsedMs(running, now)).toBe(0);
  });

  it('measures how long a run has waited in the queue', () => {
    const queued = makeRun({ status: 'queued', queueTime: '2026-03-01T10:10:00Z' });
    expect(queuedForMs(queued, now)).toBe(30_000);
    expect(queuedForMs(makeRun(), now)).toBeUndefined();
  });
});

describe('isLiveRun', () => {
  const now = Date.parse('2026-03-05T12:00:00Z');

  it('is true for recent active runs only', () => {
    expect(isLiveRun(makeRun({ status: 'running', startTime: '2026-03-05T11:00:00Z' }), now)).toBe(
      true,
    );
    expect(isLiveRun(makeRun({ status: 'succeeded' }), now)).toBe(false);
  });

  it('ignores a run stuck in the queue for days', () => {
    const stuck = makeRun({
      status: 'queued',
      startTime: undefined,
      queueTime: '2026-03-01T10:00:00Z',
    });
    expect(isLiveRun(stuck, now)).toBe(false);
  });
});

describe('durationText', () => {
  const now = Date.parse('2026-03-01T10:10:30Z');

  it('shows the finished duration, the running clock and the queue wait', () => {
    expect(durationText(makeRun(), now)).toBe('5m 00s');
    expect(
      durationText(
        makeRun({ status: 'running', durationMs: undefined, startTime: '2026-03-01T10:10:00Z' }),
        now,
      ),
    ).toBe('30s');
    const queued = makeRun({
      status: 'queued',
      startTime: undefined,
      durationMs: undefined,
      queueTime: '2026-03-01T10:09:00Z',
    });
    expect(durationText(queued, now)).toBe('Waiting 1m 30s');
  });

  it('says nothing when there is no duration', () => {
    expect(
      durationText(makeRun({ status: 'canceled', durationMs: undefined }), now),
    ).toBeUndefined();
  });
});

describe('rerunPrefill', () => {
  const base = {
    pipeline: { id: 7, name: 'Storefront CI', folder: '\\' },
    parameters: { retries: '2' },
    templateParameters: { env: 'ppe' },
  };

  it('reuses the pipeline, branch and inputs', () => {
    expect(rerunPrefill({ ...base, branch: 'dev/avery/fix', pullRequestId: undefined })).toEqual({
      definitionId: 7,
      branch: 'dev/avery/fix',
      parameters: { env: 'ppe' },
      variables: { retries: '2' },
      notice: undefined,
    });
  });

  it('falls back to the default branch for a pull request run and explains why', () => {
    const prefill = rerunPrefill({ ...base, branch: 'PR 12', pullRequestId: 12 });
    expect(prefill.branch).toBeUndefined();
    expect(prefill.notice).toMatch(/pull request/i);
  });
});

describe('validationNotices', () => {
  it('keeps problems and drops passing or empty checks', () => {
    expect(
      validationNotices([
        { result: 'ok', message: 'Fine' },
        { result: 'warning', message: ' Deprecated task ' },
        { result: 'Error', message: 'Bad yaml' },
        { result: 'warning', message: '   ' },
      ]),
    ).toEqual([
      { tone: 'warning', message: 'Deprecated task' },
      { tone: 'danger', message: 'Bad yaml' },
    ]);
    expect(validationNotices(undefined)).toEqual([]);
  });
});

describe('describeError', () => {
  it('adds the server hint and handles plain errors', () => {
    expect(
      describeError(new ApiError(409, 'CONFLICT', 'Already running.', 'Try again later.')),
    ).toBe('Already running. Try again later.');
    expect(describeError(new ApiError(500, 'X', 'Broke'))).toBe('Broke');
    expect(describeError(new Error('Boom'))).toBe('Boom');
    expect(describeError('nope')).toBe('Something went wrong.');
  });
});
