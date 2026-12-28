import type { AdoEndpoints } from '../../core/http/ado-endpoints';
import type { AdoHttp, QueryValue } from '../../core/http/ado-http';
import type {
  RawArtifact,
  RawBuild,
  RawBuildChange,
  RawBuildDefinition,
  RawBuildLog,
  RawTestRun,
  RawTimeline,
} from './raw-types';

interface Listing<T> {
  value: T[];
}

const enc = encodeURIComponent;

export interface BuildSearch {
  definitionId?: number;
  statusFilter: string;
  resultFilter?: string;
  branchName?: string;
  requestedFor?: string;
  reasonFilter?: string;
  top: number;
  continuationToken?: string;
}

export interface BuildPage {
  builds: RawBuild[];
  continuationToken?: string;
}

export interface QueueBuildRequest {
  definitionId: number;
  sourceBranch?: string;
  templateParameters?: Record<string, string>;
  parameters?: Record<string, string>;
}

/** Raw Azure DevOps build and test calls. No mapping, no business rules. */
export class PipelineGateway {
  constructor(
    private readonly http: AdoHttp,
    private readonly endpoints: AdoEndpoints,
  ) {}

  private buildApi(project: string, path: string): string {
    return this.endpoints.project(project, `_apis/build/${path}`);
  }

  async listDefinitions(project: string): Promise<RawBuildDefinition[]> {
    const data = await this.http.json<Listing<RawBuildDefinition>>({
      url: this.buildApi(project, 'definitions'),
      query: { includeAllProperties: true, includeLatestBuilds: true, $top: 1000 },
    });
    return data.value;
  }

  getDefinition(project: string, id: number): Promise<RawBuildDefinition> {
    return this.http.json<RawBuildDefinition>({ url: this.buildApi(project, `definitions/${id}`) });
  }

  async listBuilds(project: string, search: BuildSearch): Promise<BuildPage> {
    const query: Record<string, QueryValue> = {
      definitions: search.definitionId,
      statusFilter: search.statusFilter,
      resultFilter: search.resultFilter,
      branchName: search.branchName,
      requestedFor: search.requestedFor,
      reasonFilter: search.reasonFilter,
      queryOrder: 'queueTimeDescending',
      $top: search.top,
      continuationToken: search.continuationToken,
    };
    const { data, headers } = await this.http.jsonWithHeaders<Listing<RawBuild>>({
      url: this.buildApi(project, 'builds'),
      query,
    });
    return {
      builds: data.value,
      continuationToken: headers.get('x-ms-continuationtoken') ?? undefined,
    };
  }

  getBuild(project: string, id: number): Promise<RawBuild> {
    return this.http.json<RawBuild>({ url: this.buildApi(project, `builds/${id}`) });
  }

  getTimeline(project: string, id: number): Promise<RawTimeline | undefined> {
    return this.http.json<RawTimeline | undefined>({
      url: this.buildApi(project, `builds/${id}/timeline`),
    });
  }

  async listLogs(project: string, id: number): Promise<RawBuildLog[]> {
    const data = await this.http.json<Listing<RawBuildLog>>({
      url: this.buildApi(project, `builds/${id}/logs`),
    });
    return data.value;
  }

  getLogText(
    project: string,
    id: number,
    logId: number,
    startLine: number,
    endLine: number,
  ): Promise<string> {
    return this.http.text({
      url: this.buildApi(project, `builds/${id}/logs/${logId}`),
      query: { startLine, endLine },
      accept: 'text/plain',
    });
  }

  async listArtifacts(project: string, id: number): Promise<RawArtifact[]> {
    const data = await this.http.json<Listing<RawArtifact>>({
      url: this.buildApi(project, `builds/${id}/artifacts`),
    });
    return data.value;
  }

  openArtifactZip(project: string, id: number, name: string): Promise<Response> {
    return this.http.raw({
      url: this.buildApi(project, `builds/${id}/artifacts`),
      query: { artifactName: name, $format: 'zip' },
      accept: 'application/zip',
    });
  }

  async getChanges(project: string, id: number, top: number): Promise<RawBuildChange[]> {
    const data = await this.http.json<Listing<RawBuildChange>>({
      url: this.buildApi(project, `builds/${id}/changes`),
      query: { $top: top },
    });
    return data.value;
  }

  async getWorkItemRefs(project: string, id: number): Promise<{ id: string | number }[]> {
    const data = await this.http.json<Listing<{ id: string | number }>>({
      url: this.buildApi(project, `builds/${id}/workitems`),
    });
    return data.value;
  }

  async getTestRuns(project: string, id: number): Promise<RawTestRun[]> {
    const data = await this.http.json<Listing<RawTestRun>>({
      url: this.endpoints.project(project, '_apis/test/runs'),
      query: { buildUri: `vstfs:///Build/Build/${id}` },
    });
    return data.value;
  }

  queueBuild(project: string, request: QueueBuildRequest): Promise<RawBuild> {
    return this.http.json<RawBuild>({
      method: 'POST',
      url: this.buildApi(project, 'builds'),
      body: {
        definition: { id: request.definitionId },
        sourceBranch: request.sourceBranch,
        templateParameters: request.templateParameters,
        // Queue-time variables travel as a JSON string.
        parameters: request.parameters ? JSON.stringify(request.parameters) : undefined,
      },
    });
  }

  patchBuild(project: string, id: number, body: unknown): Promise<RawBuild> {
    return this.http.json<RawBuild>({
      method: 'PATCH',
      url: this.buildApi(project, `builds/${id}`),
      body,
    });
  }

  async retryStage(
    project: string,
    id: number,
    stage: string,
    forceRetryAllJobs: boolean,
  ): Promise<void> {
    await this.http.json({
      method: 'PATCH',
      url: this.buildApi(project, `builds/${id}/stages/${enc(stage)}`),
      body: { state: 'retry', forceRetryAllJobs },
      apiVersion: '7.1-preview.1',
    });
  }
}
