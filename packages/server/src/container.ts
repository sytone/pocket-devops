import type { AppConfig } from './config/config';
import { CACHE_POLICIES, CacheFactory } from './core/cache-policy';
import { AdoEndpoints } from './core/http/ado-endpoints';
import { FetchAdoHttp, type AdoHttp } from './core/http/ado-http';
import { WebLinks } from './core/http/web-links';
import { FetchGraphClient, type GraphClient } from './core/graph/graph-client';
import { AzCliTokenProvider, MICROSOFT_GRAPH_RESOURCE } from './core/token/az-cli-token-provider';
import { CachingTokenProvider } from './core/token/caching-token-provider';
import { ProcessCommandRunner } from './core/token/command-runner';
import { PatTokenProvider } from './core/token/pat-token-provider';
import { CredentialScope } from './core/token/credential-scope';
import type { TokenProvider } from './core/token/token-provider';
import { AvatarCache } from './http/avatar-cache';
import { DirectoryService } from './modules/directory/directory.service';
import { GitDiffService } from './modules/git/git-diff.service';
import { GitGateway } from './modules/git/git.gateway';
import { GitService } from './modules/git/git.service';
import { MetaService } from './modules/meta/meta.service';
import { PipelineGateway } from './modules/pipelines/pipeline.gateway';
import { PipelineService } from './modules/pipelines/pipeline.service';
import { PullRequestGateway } from './modules/pullrequests/pull-request.gateway';
import { PullRequestService } from './modules/pullrequests/pull-request.service';
import { SearchGateway } from './modules/search/search.gateway';
import { SearchService } from './modules/search/search.service';
import { WorkItemGateway } from './modules/workitems/work-item.gateway';
import { WorkItemMetadataService } from './modules/workitems/work-item-metadata.service';
import { WorkItemPlanningService } from './modules/workitems/work-item-planning.service';
import { WorkItemService } from './modules/workitems/work-item.service';
import { FileTrafficLog } from './traffic/file-traffic-log';
import { noTraffic, type TrafficRecorder } from './traffic/traffic-recorder';

export interface Container {
  config: AppConfig;
  tokens: CredentialScope;
  caches: CacheFactory;
  avatars: AvatarCache;
  traffic: TrafficRecorder;
  http: AdoHttp;
  endpoints: AdoEndpoints;
  links: WebLinks;
  meta: MetaService;
  workItems: WorkItemService;
  workItemMetadata: WorkItemMetadataService;
  workItemPlanning: WorkItemPlanningService;
  git: GitService;
  pullRequests: PullRequestService;
  pipelines: PipelineService;
  search: SearchService;
  directory: DirectoryService;
}

export interface ContainerOverrides {
  tokens?: TokenProvider;
  http?: AdoHttp;
  traffic?: TrafficRecorder;
  /** Microsoft Graph credentials and client for the org chart (Azure CLI by default, even with ADO_PAT). */
  graphTokens?: TokenProvider;
  graph?: GraphClient;
  /** Where recorder problems are reported. Defaults to stderr (server.err.log when started by start.ps1). */
  warn?: (message: string) => void;
}

/** In-memory budget for profile pictures; real ones are a few KB. */
const AVATAR_BUDGET = { maxBytes: 16 * 1024 * 1024, maxItemBytes: 256 * 1024 };

/**
 * The traffic history is a diagnostic aid: if it cannot be opened the server still starts, says so
 * once, and records nothing.
 */
export function createTrafficRecorder(
  config: AppConfig,
  warn: (message: string) => void,
): TrafficRecorder {
  if (!config.trafficLog.enabled) return noTraffic;
  try {
    return new FileTrafficLog(config.dataDir, {
      maxBytes: config.trafficLog.maxBytes,
      files: config.trafficLog.files,
      onError: warn,
    });
  } catch (error) {
    warn(`Traffic history is disabled: ${error instanceof Error ? error.message : String(error)}`);
    return noTraffic;
  }
}

/** Composition root: the only place concrete classes are wired together. */
export function createContainer(config: AppConfig, overrides: ContainerOverrides = {}): Container {
  const warn = overrides.warn ?? ((message: string) => console.warn(message));
  // Every cache and the HTTP client share this scope, so a 401 also retires cached data.
  const tokens = new CredentialScope(
    overrides.tokens ??
      (config.pat
        ? new PatTokenProvider(config.pat)
        : new CachingTokenProvider(
            new AzCliTokenProvider(new ProcessCommandRunner(), config.azCommand),
          )),
  );
  const traffic = overrides.traffic ?? createTrafficRecorder(config, warn);
  const caches = new CacheFactory(tokens, traffic);
  const avatars = new AvatarCache(CACHE_POLICIES.avatars, AVATAR_BUDGET);
  const http = overrides.http ?? new FetchAdoHttp(tokens, { traffic });
  const endpoints = new AdoEndpoints(config.organization);
  const links = new WebLinks(config.organization);
  const meta = new MetaService(http, endpoints, tokens, caches);

  const workItemGateway = new WorkItemGateway(http, endpoints);
  const workItemMetadata = new WorkItemMetadataService(workItemGateway, caches);
  const workItems = new WorkItemService(workItemGateway, workItemMetadata, links);
  const workItemPlanning = new WorkItemPlanningService(workItemGateway);

  const gitGateway = new GitGateway(http, endpoints);
  const diffs = new GitDiffService(gitGateway);
  const git = new GitService(gitGateway, links, diffs, caches);

  const pullRequests = new PullRequestService(
    new PullRequestGateway(http, endpoints),
    links,
    meta,
    workItems,
    diffs,
    caches,
    config.mentionAliases,
  );
  const pipelines = new PipelineService(
    new PipelineGateway(http, endpoints),
    links,
    meta,
    workItems,
    git,
    caches,
  );
  // Graph has its own credential and scope: the Azure DevOps PAT or token is never sent to Graph, nor the
  // reverse, and a Graph 401 starts a new Graph epoch without touching Azure DevOps caches.
  const graphScope = new CredentialScope(
    overrides.graphTokens ??
      new CachingTokenProvider(
        new AzCliTokenProvider(
          new ProcessCommandRunner(),
          config.azCommand,
          MICROSOFT_GRAPH_RESOURCE,
        ),
      ),
  );
  const directory = new DirectoryService(
    overrides.graph ?? new FetchGraphClient(graphScope),
    graphScope,
    caches,
  );
  const search = new SearchService(new SearchGateway(http, endpoints), workItems, gitGateway);

  return {
    config,
    tokens,
    caches,
    avatars,
    traffic,
    http,
    endpoints,
    links,
    meta,
    workItems,
    workItemMetadata,
    workItemPlanning,
    git,
    pullRequests,
    pipelines,
    search,
    directory,
  };
}
