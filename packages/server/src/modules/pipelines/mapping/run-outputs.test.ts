import { describe, expect, it } from 'vitest';
import { mapArtifact, summarizeTests } from './run-outputs';

describe('mapArtifact', () => {
  it('reads size and flags downloadable kinds', () => {
    expect(
      mapArtifact({
        id: 1,
        name: 'drop',
        resource: { type: 'Container', properties: { artifactsize: '2048' } },
      }),
    ).toEqual({
      id: 1,
      name: 'drop',
      kind: 'Container',
      sizeBytes: 2048,
      downloadable: true,
    });
    expect(mapArtifact({ id: 2, name: 'x', resource: { type: 'FilePath' } })).toMatchObject({
      downloadable: false,
      sizeBytes: undefined,
    });
  });
});

describe('summarizeTests', () => {
  it('derives failures, drops empty completed runs and lists failures first', () => {
    const summary = summarizeTests([
      {
        id: 1,
        name: 'Unit',
        state: 'Completed',
        totalTests: 100,
        passedTests: 95,
        notApplicableTests: 2,
        incompleteTests: 1,
      },
      { id: 2, name: 'Bookkeeping', state: 'Completed', totalTests: 0, passedTests: 0 },
      { id: 3, name: 'Integration', state: 'Completed', totalTests: 10, passedTests: 10 },
      { id: 4, name: 'Running', state: 'InProgress', totalTests: 0 },
    ]);

    expect(summary.runs.map((run) => run.name)).toEqual(['Unit', 'Integration', 'Running']);
    expect(summary.runs[0]).toMatchObject({ failedTests: 2, otherTests: 3 });
    expect(summary).toMatchObject({
      totalTests: 110,
      passedTests: 105,
      failedTests: 2,
      otherTests: 3,
    });
  });
});
