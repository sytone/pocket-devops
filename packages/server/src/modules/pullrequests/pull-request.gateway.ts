import type { AdoEndpoints } from '../../core/http/ado-endpoints';
import type { AdoHttp, QueryValue } from '../../core/http/ado-http';
import type { RawCommit } from '../git/raw-types';
import type {
  RawIteration,
  RawIterationChanges,
  RawPolicyEvaluation,
  RawPullRequest,
  RawReviewer,
  RawThread,
  RawThreadComment,
  RawWorkItemRef,
} from './raw-types';

interface Listing<T> {
  value: T[];
}

const enc = encodeURIComponent;

export interface PullRequestSearch {
  status: 'active' | 'completed' | 'abandoned' | 'all';
  creatorId?: string;
  reviewerId?: string;
  repositoryId?: string;
  targetRefName?: string;
  top: number;
  skip: number;
}

/** Raw Azure DevOps pull request calls. No mapping, no business rules. */
export class PullRequestGateway {
  constructor(
    private readonly http: AdoHttp,
    private readonly endpoints: AdoEndpoints,
  ) {}

  private prUrl(project: string, repoId: string, id: number, path = ''): string {
    return this.endpoints.project(
      project,
      `_apis/git/repositories/${enc(repoId)}/pullrequests/${id}/${path}`,
    );
  }

  async search(project: string, search: PullRequestSearch): Promise<RawPullRequest[]> {
    const query: Record<string, QueryValue> = {
      'searchCriteria.status': search.status,
      'searchCriteria.creatorId': search.creatorId,
      'searchCriteria.reviewerId': search.reviewerId,
      'searchCriteria.repositoryId': search.repositoryId,
      'searchCriteria.targetRefName': search.targetRefName,
      $top: search.top,
      $skip: search.skip,
    };
    const data = await this.http.json<Listing<RawPullRequest>>({
      url: this.endpoints.project(project, '_apis/git/pullrequests'),
      query,
    });
    return data.value;
  }

  /** Looks a pull request up by its organisation-unique id, without knowing its repository. */
  getById(project: string, id: number): Promise<RawPullRequest> {
    return this.http.json<RawPullRequest>({
      url: this.endpoints.project(project, `_apis/git/pullrequests/${id}`),
    });
  }

  patch(project: string, repoId: string, id: number, body: unknown): Promise<RawPullRequest> {
    return this.http.json<RawPullRequest>({
      method: 'PATCH',
      url: this.prUrl(project, repoId, id),
      body,
    });
  }

  async getPolicies(
    project: string,
    projectId: string,
    id: number,
  ): Promise<RawPolicyEvaluation[]> {
    const data = await this.http.json<Listing<RawPolicyEvaluation>>({
      url: this.endpoints.project(project, '_apis/policy/evaluations'),
      query: { artifactId: `vstfs:///CodeReview/CodeReviewId/${projectId}/${id}` },
      apiVersion: '7.1-preview.1',
    });
    return data.value;
  }

  async getWorkItemRefs(project: string, repoId: string, id: number): Promise<RawWorkItemRef[]> {
    const data = await this.http.json<Listing<RawWorkItemRef>>({
      url: this.prUrl(project, repoId, id, 'workitems'),
    });
    return data.value;
  }

  async getCommits(project: string, repoId: string, id: number): Promise<RawCommit[]> {
    const data = await this.http.json<Listing<RawCommit>>({
      url: this.prUrl(project, repoId, id, 'commits'),
    });
    return data.value;
  }

  async getIterations(project: string, repoId: string, id: number): Promise<RawIteration[]> {
    const data = await this.http.json<Listing<RawIteration>>({
      url: this.prUrl(project, repoId, id, 'iterations'),
    });
    return data.value;
  }

  getIterationChanges(
    project: string,
    repoId: string,
    id: number,
    iteration: number,
    page: { top: number; skip: number },
  ): Promise<RawIterationChanges> {
    return this.http.json<RawIterationChanges>({
      url: this.prUrl(project, repoId, id, `iterations/${iteration}/changes`),
      query: { $top: page.top, $skip: page.skip },
    });
  }

  async getThreads(project: string, repoId: string, id: number): Promise<RawThread[]> {
    const data = await this.http.json<Listing<RawThread>>({
      url: this.prUrl(project, repoId, id, 'threads'),
    });
    return data.value;
  }

  createThread(project: string, repoId: string, id: number, body: unknown): Promise<RawThread> {
    return this.http.json<RawThread>({
      method: 'POST',
      url: this.prUrl(project, repoId, id, 'threads'),
      body,
    });
  }

  addComment(
    project: string,
    repoId: string,
    id: number,
    threadId: number,
    body: unknown,
  ): Promise<RawThreadComment> {
    return this.http.json<RawThreadComment>({
      method: 'POST',
      url: this.prUrl(project, repoId, id, `threads/${threadId}/comments`),
      body,
    });
  }

  patchThread(
    project: string,
    repoId: string,
    id: number,
    threadId: number,
    body: unknown,
  ): Promise<RawThread> {
    return this.http.json<RawThread>({
      method: 'PATCH',
      url: this.prUrl(project, repoId, id, `threads/${threadId}`),
      body,
    });
  }

  putReviewer(
    project: string,
    repoId: string,
    id: number,
    userId: string,
    body: unknown,
  ): Promise<RawReviewer> {
    return this.http.json<RawReviewer>({
      method: 'PUT',
      url: this.prUrl(project, repoId, id, `reviewers/${enc(userId)}`),
      body,
    });
  }
}
