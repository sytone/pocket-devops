import { describe, expect, it } from 'vitest';
import { build, links } from './fixtures';
import { mapPipeline, sortPipelines } from './pipelines';

describe('mapPipeline', () => {
  it('detects yaml pipelines and carries the latest run', () => {
    const pipeline = mapPipeline(
      {
        id: 7,
        name: 'CI',
        path: '\\Storefront',
        process: { type: 2, yamlFilename: 'azure-pipelines.yml' },
        repository: { id: 'r1', name: 'storefront', defaultBranch: 'refs/heads/main' },
        latestBuild: build({ definition: undefined }),
      },
      'p',
      links,
    );
    expect(pipeline).toMatchObject({
      kind: 'yaml',
      yamlPath: 'azure-pipelines.yml',
      defaultBranch: 'main',
      queueStatus: 'enabled',
    });
    expect(pipeline.latestRun?.pipeline).toMatchObject({ id: 7, name: 'CI' });
  });

  it('treats other processes as classic and reads paused state', () => {
    const pipeline = mapPipeline(
      { id: 1, name: 'Old', process: { type: 1 }, queueStatus: 'paused' },
      'p',
      links,
    );
    expect(pipeline).toMatchObject({ kind: 'classic', queueStatus: 'paused', yamlPath: undefined });
  });
});

describe('sortPipelines', () => {
  it('sorts by latest activity and sinks pipelines that never ran', () => {
    const make = (name: string, queueTime?: string) =>
      mapPipeline(
        { id: name.length, name, latestBuild: queueTime ? build({ queueTime }) : undefined },
        'p',
        links,
      );
    const sorted = sortPipelines([
      make('never'),
      make('old', '2025-01-01T00:00:00Z'),
      make('new', '2026-01-01T00:00:00Z'),
    ]);
    expect(sorted.map((p) => p.name)).toEqual(['new', 'old', 'never']);
  });
});
