import type { BuildArtifact, BuildChange, TestRunSummary, TestSummary } from '@pocket/shared';
import type { RawArtifact, RawBuildChange, RawTestRun } from '../raw-types';

const DOWNLOADABLE_ARTIFACTS = new Set(['Container', 'PipelineArtifact']);

export function mapArtifact(raw: RawArtifact): BuildArtifact {
  const kind = raw.resource.type ?? 'Unknown';
  const size = Number(raw.resource.properties?.artifactsize);
  return {
    id: raw.id,
    name: raw.name,
    kind,
    sizeBytes: Number.isFinite(size) && size > 0 ? size : undefined,
    downloadable: DOWNLOADABLE_ARTIFACTS.has(kind),
  };
}

export function mapBuildChange(raw: RawBuildChange, webUrl?: string): BuildChange {
  return {
    id: raw.id,
    message: raw.message ?? '',
    author: raw.author?.displayName,
    timestamp: raw.timestamp,
    webUrl,
  };
}

function mapTestRun(raw: RawTestRun): TestRunSummary {
  const total = raw.totalTests ?? 0;
  const passed = raw.passedTests ?? 0;
  const other = (raw.notApplicableTests ?? 0) + (raw.incompleteTests ?? 0);
  return {
    id: raw.id,
    name: raw.name,
    state: raw.state ?? 'Unknown',
    totalTests: total,
    passedTests: passed,
    failedTests: Math.max(0, total - passed - other),
    otherTests: other,
    webUrl: raw.webAccessUrl,
  };
}

/** Failures first. Empty bookkeeping runs (e.g. internal CloudTest runs) are dropped. */
export function summarizeTests(raws: RawTestRun[]): TestSummary {
  const runs = raws
    .map(mapTestRun)
    .filter((run) => run.totalTests > 0 || run.state !== 'Completed')
    .sort(
      (a, b) =>
        b.failedTests - a.failedTests ||
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    );
  const sum = (pick: (run: TestRunSummary) => number): number =>
    runs.reduce((total, run) => total + pick(run), 0);
  return {
    totalTests: sum((run) => run.totalTests),
    passedTests: sum((run) => run.passedTests),
    failedTests: sum((run) => run.failedTests),
    otherTests: sum((run) => run.otherTests),
    runs,
  };
}
