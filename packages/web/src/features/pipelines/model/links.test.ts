import { describe, expect, it } from 'vitest';
import { commitPath, logPath, pipelinePath, pullRequestPath, runPath, workItemPath } from './links';
import { parseRunTab } from './runTabs';

describe('links', () => {
  it('builds the in-app addresses the GUIDE promises', () => {
    expect(runPath(5)).toBe('/pipelines/run/5');
    expect(logPath(5, 12)).toBe('/pipelines/run/5/log/12');
    expect(pipelinePath(9)).toBe('/pipelines/def/9');
    expect(pullRequestPath(77)).toBe('/code/pr/77');
    expect(workItemPath(1234)).toBe('/work/1234');
  });

  it('links a commit only when the repository is known', () => {
    expect(commitPath('Storefront Repo', 'abc123')).toBe(
      '/code/repos/Storefront%20Repo/commit/abc123',
    );
    expect(commitPath(undefined, 'abc123')).toBeUndefined();
  });
});

describe('parseRunTab', () => {
  it('accepts known tabs and falls back to the summary', () => {
    expect(parseRunTab('tests')).toBe('tests');
    expect(parseRunTab('nonsense')).toBe('summary');
    expect(parseRunTab(null)).toBe('summary');
  });
});
