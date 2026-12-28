import { describe, expect, it } from 'vitest';
import { parseArtifactLink, relatedWorkItemIds, workItemIdFromUrl } from './relations';

describe('workItemIdFromUrl', () => {
  it('takes the trailing id', () => {
    expect(workItemIdFromUrl('https://dev.azure.com/contoso/_apis/wit/workItems/1234')).toBe(1234);
    expect(
      workItemIdFromUrl('https://dev.azure.com/contoso/_apis/wit/workItems/abc'),
    ).toBeUndefined();
    expect(workItemIdFromUrl('https://x/0')).toBeUndefined();
  });
});

describe('parseArtifactLink', () => {
  it('reads pull requests, commits, branches and builds', () => {
    expect(parseArtifactLink('vstfs:///Git/PullRequestId/proj%2Frepo%2F77')).toEqual({
      type: 'pullRequest',
      repoId: 'repo',
      pullRequestId: 77,
    });
    expect(parseArtifactLink('vstfs:///Git/Commit/proj%2Frepo%2Fabc123')).toEqual({
      type: 'commit',
      repoId: 'repo',
      commitId: 'abc123',
    });
    expect(parseArtifactLink('vstfs:///Git/Ref/proj%2Frepo%2FGBfeature%2Fx')).toEqual({
      type: 'branch',
      repoId: 'repo',
      branch: 'feature/x',
    });
    expect(parseArtifactLink('vstfs:///Build/Build/4321')).toEqual({
      type: 'build',
      buildId: 4321,
    });
  });

  it('keeps anything it does not understand', () => {
    expect(parseArtifactLink('vstfs:///Wiki/WikiPage/x')).toEqual({
      type: 'other',
      uri: 'vstfs:///Wiki/WikiPage/x',
    });
    expect(parseArtifactLink('vstfs:///Build/Build/notanumber')).toMatchObject({ type: 'other' });
    expect(parseArtifactLink('vstfs:///Git/PullRequestId/proj%2Frepo%2Fabc')).toMatchObject({
      type: 'other',
    });
  });
});

describe('relatedWorkItemIds', () => {
  it('collects unique ids for known work item link types only', () => {
    const ids = relatedWorkItemIds([
      { rel: 'System.LinkTypes.Hierarchy-Forward', url: 'https://x/_apis/wit/workItems/10' },
      { rel: 'System.LinkTypes.Related', url: 'https://x/_apis/wit/workItems/10' },
      { rel: 'ArtifactLink', url: 'vstfs:///Git/Commit/a' },
      { rel: 'AttachedFile', url: 'https://x/attachments/1' },
    ] as never);
    expect(ids).toEqual([10]);
  });
});
