import type { PipelineSummary } from '@pocket/shared';
import type { WebLinks } from '../../../core/http/web-links';
import { shortRefName } from '../../../core/mapping';
import type { RawBuildDefinition } from '../raw-types';
import { mapRun } from './runs';

function mapQueueStatus(raw?: string): PipelineSummary['queueStatus'] {
  return raw === 'paused' || raw === 'disabled' ? raw : 'enabled';
}

export function mapPipeline(
  raw: RawBuildDefinition,
  project: string,
  links: WebLinks,
): PipelineSummary {
  const isYaml = raw.process?.type === 2;
  const repository = raw.repository;
  const latest = raw.latestBuild;
  return {
    id: raw.id,
    name: raw.name,
    folder: raw.path ?? '\\',
    kind: isYaml ? 'yaml' : 'classic',
    queueStatus: mapQueueStatus(raw.queueStatus),
    repo:
      repository?.id && repository.name ? { id: repository.id, name: repository.name } : undefined,
    defaultBranch: repository?.defaultBranch ? shortRefName(repository.defaultBranch) : undefined,
    yamlPath: isYaml ? raw.process?.yamlFilename : undefined,
    latestRun: latest
      ? mapRun(
          {
            ...latest,
            definition: latest.definition ?? { id: raw.id, name: raw.name, path: raw.path },
          },
          project,
          links,
        )
      : undefined,
    webUrl: links.pipeline(project, raw.id),
  };
}

/** Most recently active first; pipelines that never ran sink to the bottom. */
export function sortPipelines(pipelines: PipelineSummary[]): PipelineSummary[] {
  const activity = (pipeline: PipelineSummary): number => {
    const when = pipeline.latestRun?.queueTime;
    return when ? new Date(when).getTime() : 0;
  };
  return [...pipelines].sort(
    (a, b) =>
      activity(b) - activity(a) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
}
