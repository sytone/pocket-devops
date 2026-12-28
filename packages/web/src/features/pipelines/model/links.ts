/** Every in-app address this feature links to, in one place. */
export const runPath = (runId: number): string => `/pipelines/run/${runId}`;

export const logPath = (runId: number, logId: number): string => `${runPath(runId)}/log/${logId}`;

export const pipelinePath = (definitionId: number): string => `/pipelines/def/${definitionId}`;

export const pullRequestPath = (pullRequestId: number): string => `/code/pr/${pullRequestId}`;

export const workItemPath = (workItemId: number): string => `/work/${workItemId}`;

/** A commit page in the code feature. Needs the repository name; without it there is nowhere to link. */
export const commitPath = (repoName: string | undefined, sha: string): string | undefined =>
  repoName ? `/code/repos/${encodeURIComponent(repoName)}/commit/${sha}` : undefined;
