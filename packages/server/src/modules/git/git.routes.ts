import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  commitListQuerySchema,
  compareQuerySchema,
  diffQuerySchema,
  extensionOf,
  fileQuerySchema,
  refListQuerySchema,
  treeQuerySchema,
  type VersionSpec,
  type VersionType,
} from '@pocket/shared';
import { pipeUpstream } from '../../http/stream';
import { parseInput } from '../../core/validation';
import type { GitService } from './git.service';

const repoParams = z.object({ repo: z.string().min(1).max(200) });
const commitParams = repoParams.extend({
  commitId: z.string().regex(/^[0-9a-fA-F]{4,64}$/, 'Invalid commit id.'),
});
const rawQuery = fileQuerySchema.extend({ download: z.enum(['1', 'true']).optional() });
const comparePathQuery = compareQuerySchema.extend({ path: z.string().trim().min(1).max(2000) });

const IMAGE_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  svg: 'image/svg+xml',
  avif: 'image/avif',
};

const FULL_SHA = /^[0-9a-f]{40}$/i;

export function toVersion(value?: string, type: VersionType = 'branch'): VersionSpec | undefined {
  return value ? { type, value } : undefined;
}

/** Compare endpoints take plain names; a 40-char hex string is treated as a commit. */
const toCompareVersion = (value: string): VersionSpec => ({
  type: FULL_SHA.test(value) ? 'commit' : 'branch',
  value,
});

export function registerGitRoutes(app: FastifyInstance, git: GitService): void {
  app.get('/api/repos', (request) => git.listRepos(request.project));

  app.get('/api/repos/:repo', (request) => {
    const { repo } = parseInput(repoParams, request.params);
    return git.getRepo(request.project, repo);
  });

  app.get('/api/repos/:repo/refs', (request) => {
    const { repo } = parseInput(repoParams, request.params);
    const { kind, q, withStats } = parseInput(refListQuerySchema, request.query);
    return git.listRefs(request.project, repo, { kind, q, withStats });
  });

  app.get('/api/repos/:repo/tree', (request) => {
    const { repo } = parseInput(repoParams, request.params);
    const { path, version, versionType } = parseInput(treeQuerySchema, request.query);
    return git.listTree(request.project, repo, path, toVersion(version, versionType));
  });

  app.get('/api/repos/:repo/file', (request) => {
    const { repo } = parseInput(repoParams, request.params);
    const { path, version, versionType } = parseInput(fileQuerySchema, request.query);
    return git.getFile(request.project, repo, path, toVersion(version, versionType));
  });

  app.get('/api/repos/:repo/raw', async (request, reply) => {
    const { repo } = parseInput(repoParams, request.params);
    const { path, version, versionType, download } = parseInput(rawQuery, request.query);
    const upstream = await git.openRaw(
      request.project,
      repo,
      path,
      toVersion(version, versionType),
    );
    const name = path.split('/').pop() ?? 'file';
    const imageType = IMAGE_TYPES[extensionOf(path)];

    return pipeUpstream(reply, upstream, {
      contentType:
        imageType ?? (download ? 'application/octet-stream' : 'text/plain; charset=utf-8'),
      downloadAs: download ? name : undefined,
    });
  });

  app.get('/api/repos/:repo/commits', (request) => {
    const { repo } = parseInput(repoParams, request.params);
    const { version, versionType, path, author, limit, offset } = parseInput(
      commitListQuerySchema,
      request.query,
    );
    return git.listCommits(request.project, repo, {
      version: toVersion(version, versionType),
      path,
      author,
      limit,
      offset,
    });
  });

  app.get('/api/repos/:repo/commits/:commitId', (request) => {
    const { repo, commitId } = parseInput(commitParams, request.params);
    return git.getCommit(request.project, repo, commitId);
  });

  app.get('/api/repos/:repo/commits/:commitId/diff', (request) => {
    const { repo, commitId } = parseInput(commitParams, request.params);
    const { path } = parseInput(diffQuerySchema, request.query);
    return git.getCommitFileDiff(request.project, repo, commitId, path);
  });

  app.get('/api/repos/:repo/compare', (request) => {
    const { repo } = parseInput(repoParams, request.params);
    const { base, target } = parseInput(compareQuerySchema, request.query);
    return git.compare(request.project, repo, toCompareVersion(base), toCompareVersion(target));
  });

  app.get('/api/repos/:repo/compare/diff', (request) => {
    const { repo } = parseInput(repoParams, request.params);
    const { base, target, path } = parseInput(comparePathQuery, request.query);
    return git.getCompareFileDiff(
      request.project,
      repo,
      toCompareVersion(base),
      toCompareVersion(target),
      path,
    );
  });
}
