import { describe, expect, it } from 'vitest';
import { build, links } from './fixtures';
import { branchLabel, mapRun, mapRunDetail } from './runs';

describe('branchLabel', () => {
  it('shortens branches and recognises pull request merge refs', () => {
    expect(branchLabel('refs/heads/release/1.2')).toEqual({ branch: 'release/1.2' });
    expect(branchLabel('refs/pull/456/merge')).toEqual({ branch: 'PR 456', pullRequestId: 456 });
    expect(branchLabel(undefined)).toEqual({ branch: '' });
  });
});

describe('mapRun', () => {
  it('computes duration only for finished runs', () => {
    expect(mapRun(build(), 'FabrikamWeb', links).durationMs).toBe(5 * 60_000 + 30_000);
    expect(
      mapRun(build({ status: 'inProgress', result: undefined, finishTime: undefined }), 'p', links)
        .durationMs,
    ).toBeUndefined();
  });

  it('ignores the 0001 placeholder date ADO uses for "not finished"', () => {
    const run = mapRun(build({ finishTime: '0001-01-01T00:00:00Z' }), 'p', links);
    expect(run.durationMs).toBeUndefined();
  });

  it('takes the pull request number from the trigger info when the branch is not a PR ref', () => {
    expect(mapRun(build({ triggerInfo: { 'pr.number': '88' } }), 'p', links).pullRequestId).toBe(
      88,
    );
    expect(mapRun(build({ sourceBranch: 'refs/pull/5/merge' }), 'p', links).pullRequestId).toBe(5);
  });

  it('drops blank tags and links to the official UI', () => {
    const run = mapRun(build({ tags: ['release', ' ', ''] }), 'Fabrikam Web', links);
    expect(run.tags).toEqual(['release']);
    expect(run.webUrl).toBe(
      'https://dev.azure.com/contoso/Fabrikam%20Web/_build/results?buildId=10',
    );
  });
});

describe('mapRunDetail', () => {
  it('parses JSON parameters defensively and flags cancellable runs', () => {
    const detail = mapRunDetail(
      build({ status: 'inProgress', result: undefined, parameters: '{"a":1,"b":"x"}' }),
      'p',
      links,
    );
    expect(detail.parameters).toEqual({ a: '1', b: 'x' });
    expect(detail.canCancel).toBe(true);

    expect(mapRunDetail(build({ parameters: 'not json' }), 'p', links).parameters).toEqual({});
    expect(mapRunDetail(build(), 'p', links).canCancel).toBe(false);
  });
});
