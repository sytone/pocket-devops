import { adoProjectUrl } from '@pocket/shared';

const enc = encodeURIComponent;

/** Deep links into the official Azure DevOps web UI, for "Open in Azure DevOps". */
export class WebLinks {
  constructor(private readonly organization: string) {}

  private base(project: string): string {
    return adoProjectUrl(this.organization, project);
  }

  workItem(project: string, id: number): string {
    return `${this.base(project)}/_workitems/edit/${id}`;
  }

  repo(project: string, repo: string): string {
    return `${this.base(project)}/_git/${enc(repo)}`;
  }

  pullRequest(project: string, repo: string, id: number): string {
    return `${this.repo(project, repo)}/pullrequest/${id}`;
  }

  commit(project: string, repo: string, id: string): string {
    return `${this.repo(project, repo)}/commit/${id}`;
  }

  run(project: string, id: number): string {
    return `${this.base(project)}/_build/results?buildId=${id}`;
  }

  pipeline(project: string, definitionId: number): string {
    return `${this.base(project)}/_build?definitionId=${definitionId}`;
  }
}
