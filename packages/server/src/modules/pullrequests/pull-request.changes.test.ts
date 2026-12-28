import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../config/config';
import { createContainer } from '../../container';
import type { AdoHttp, AdoRequest } from '../../core/http/ado-http';
import type { TokenProvider } from '../../core/token/token-provider';

const tokens: TokenProvider = {
  getToken: async () => ({ scheme: 'Bearer', value: 't', expiresOn: Date.now() + 3_600_000 }),
  invalidate: () => {},
};

// As pull request iterations report them: a deletion has path null, no new blob and only originalPath,
// and later entries follow it.
const ENTRIES = [
  {
    changeTrackingId: 1,
    changeType: 'delete',
    originalPath: '/docs/Removed.md',
    item: { path: null, originalObjectId: 'GONE' },
  },
  {
    changeTrackingId: 2,
    changeType: 'edit',
    item: { objectId: 'NEW', originalObjectId: 'OLD', path: '/src/app.ts' },
  },
  {
    changeTrackingId: 3,
    changeType: 'rename',
    originalPath: '/src/old-name.ts',
    item: { objectId: 'R2', originalObjectId: 'R1', path: '/src/new-name.ts' },
  },
  { changeTrackingId: 4, changeType: 'edit', item: { objectId: 'X', path: null } }, // no path anywhere
];

const BLOBS: Record<string, string> = {
  GONE: 'old line\n',
  OLD: 'a\n',
  NEW: 'b\n',
  R1: 'same\n',
  R2: 'same\n',
};

function setup() {
  const writes: AdoRequest[] = [];
  const http: AdoHttp = {
    async json<T>(request: AdoRequest): Promise<T> {
      const url = request.url;
      if (request.method === 'POST') {
        writes.push(request);
        return {
          id: 9,
          status: 'active',
          comments: [
            {
              id: 1,
              parentCommentId: 0,
              content: 'Hi',
              commentType: 'text',
              author: { id: 'u1', displayName: 'Avery Smith' },
              publishedDate: '2026-01-01T00:00:00Z',
            },
          ],
        } as T;
      }
      if (/_apis\/git\/pullrequests\/\d+$/.test(url))
        return { pullRequestId: 7, repository: { id: 'repo-1', name: 'storefront' } } as T;
      if (url.endsWith('/iterations')) return { value: [{ id: 3 }] } as T;
      if (url.includes('/iterations/3/changes')) return { changeEntries: ENTRIES } as T;
      return { value: [] } as T;
    },
    async jsonWithHeaders<T>(request: AdoRequest) {
      return { data: await this.json<T>(request), headers: new Headers() };
    },
    async text() {
      return '';
    },
    async raw(request: AdoRequest) {
      const id = /blobs\/([^/?]+)/.exec(request.url)?.[1];
      return new Response(id ? BLOBS[id] : '');
    },
  };
  const config = loadConfig({
    ADO_ORG: 'contoso',
    ADO_PROJECT: 'Web',
    TRAFFIC_LOG: 'off',
  } as unknown as NodeJS.ProcessEnv);
  return { ...createContainer(config, { tokens, http }), writes };
}

describe('pull request changes with a deleted file Azure DevOps reports without item.path', () => {
  it('lists the deleted file under its old path, keeps later entries and rename paths, and drops pathless ones', async () => {
    const { pullRequests } = setup();
    const { changes } = await pullRequests.getChanges('Web', 7);
    expect(changes).toEqual([
      {
        path: '/docs/Removed.md',
        originalPath: '/docs/Removed.md',
        changeType: 'delete',
        isFolder: false,
      },
      { path: '/src/app.ts', changeType: 'edit', isFolder: false },
      {
        path: '/src/new-name.ts',
        originalPath: '/src/old-name.ts',
        changeType: 'rename',
        isFolder: false,
      },
    ]);
  });

  it('opens the deleted file and the files after it', async () => {
    const { pullRequests } = setup();
    const deleted = await pullRequests.getFileDiff('Web', 7, '/docs/removed.md');
    expect(deleted).toMatchObject({ path: '/docs/Removed.md', changeType: 'delete', deletions: 1 });
    const later = await pullRequests.getFileDiff('Web', 7, '/src/app.ts');
    expect(later).toMatchObject({ path: '/src/app.ts', changeType: 'edit', additions: 1 });
  });

  it('anchors a line comment on a later file to its change', async () => {
    const { pullRequests, writes } = setup();
    await pullRequests.createThread('Web', 7, { content: 'Hi', filePath: '/src/app.ts', line: 1 });
    expect(writes[0]!.body).toMatchObject({
      pullRequestThreadContext: { changeTrackingId: 2 },
    });
  });
});
