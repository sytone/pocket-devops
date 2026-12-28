import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../config/config';
import { createContainer } from '../../container';
import type { AdoHttp, AdoRequest } from '../../core/http/ado-http';
import type { TokenProvider } from '../../core/token/token-provider';
import { ValidationError } from '../../core/errors';

const ID = '11111111-2222-3333-4444-55555555AAAA';
const OTHER_ORG_ID = '99999999-8888-7777-6666-555555555555';
const TAG = `@<${ID}>`;

const tokens: TokenProvider = {
  getToken: async () => ({ scheme: 'Bearer', value: 't', expiresOn: Date.now() + 3_600_000 }),
  invalidate: () => {},
};

const comment = (content: string, id = 1, parentCommentId = 0) => ({
  id,
  parentCommentId,
  content,
  commentType: 'text',
  author: { id: 'u1', displayName: 'Avery Smith', uniqueName: 'avery@example.com' },
  publishedDate: '2026-01-01T00:00:00Z',
});

/** A fake Azure DevOps that records every write exactly as the transport would send it. */
function setup(aliases = `contoso/helper=${ID.toLowerCase()} fabrikam/helper=${OTHER_ORG_ID}`) {
  const writes: AdoRequest[] = [];
  const http: AdoHttp = {
    async json<T>(request: AdoRequest): Promise<T> {
      const url = request.url;
      if (request.method === 'POST') {
        writes.push(request);
        const body = request.body as { content?: string; comments?: { content: string }[] };
        if (url.endsWith('/threads'))
          return { id: 40, status: 'active', comments: [comment(body.comments![0]!.content)] } as T;
        return comment(body.content!, 2, 1) as T;
      }
      if (/_apis\/git\/pullrequests\/\d+$/.test(url))
        return {
          pullRequestId: 7,
          repository: { id: 'repo-1', name: 'storefront', project: { id: 'p1', name: 'Web' } },
        } as T;
      if (url.endsWith('/iterations')) return { value: [{ id: 3 }] } as T;
      if (url.includes('/iterations/3/changes'))
        return { changeEntries: [{ changeTrackingId: 5, item: { path: '/src/a.ts' } }] } as T;
      return { value: [] } as T;
    },
    async jsonWithHeaders<T>(request: AdoRequest) {
      return { data: await this.json<T>(request), headers: new Headers() };
    },
    async text() {
      return '';
    },
    async raw() {
      return new Response('');
    },
  };
  const config = loadConfig({
    ADO_ORG: 'contoso',
    ADO_PROJECT: 'Web',
    MENTION_ALIASES: aliases,
    TRAFFIC_LOG: 'off',
  } as unknown as NodeJS.ProcessEnv);
  const { pullRequests } = createContainer(config, { tokens, http });
  return { pullRequests, writes };
}

describe('pull request comments with mention aliases', () => {
  it('sends a new thread with the native mention, keeping status and spacing', async () => {
    const { pullRequests, writes } = setup();
    await pullRequests.createThread('Web', 7, {
      content: '@Helper  please update the PR, thanks @helper!',
      status: 'closed',
    });
    expect(writes).toHaveLength(1);
    expect(writes[0]!.body).toEqual({
      comments: [
        {
          parentCommentId: 0,
          content: `${TAG}  please update the PR, thanks ${TAG}!`,
          commentType: 1,
        },
      ],
      status: 4,
    });
  });

  it('keeps the file, line and iteration tracking of an inline comment', async () => {
    const { pullRequests, writes } = setup();
    await pullRequests.createThread('Web', 7, {
      content: 'Can you fix this, @helper? Not `@helper`.',
      filePath: '/src/a.ts',
      line: 12,
    });
    expect(writes[0]!.body).toEqual({
      comments: [
        {
          parentCommentId: 0,
          content: `Can you fix this, ${TAG}? Not \`@helper\`.`,
          commentType: 1,
        },
      ],
      status: 1,
      threadContext: {
        filePath: '/src/a.ts',
        rightFileStart: { line: 12, offset: 1 },
        rightFileEnd: { line: 12, offset: 2 },
      },
      pullRequestThreadContext: {
        iterationContext: { firstComparingIteration: 1, secondComparingIteration: 3 },
        changeTrackingId: 5,
      },
    });
  });

  it('sends a reply under its parent, leaving existing native mentions and other names alone', async () => {
    const { pullRequests, writes } = setup();
    const native = `@<${OTHER_ORG_ID}>`;
    await pullRequests.reply('Web', 7, 40, {
      content: `${native} and @someone, then @helper`,
      parentCommentId: 1,
    });
    expect(writes[0]!.url).toMatch(/\/threads\/40\/comments$/);
    expect(writes[0]!.body).toEqual({
      content: `${native} and @someone, then ${TAG}`,
      parentCommentId: 1,
      commentType: 1,
    });
  });

  it("never uses another organization's identity, and sends text unchanged without aliases", async () => {
    const fabrikamOnly = setup(`fabrikam/helper=${OTHER_ORG_ID}`);
    await fabrikamOnly.pullRequests.reply('Web', 7, 40, { content: '@helper', parentCommentId: 1 });
    expect(fabrikamOnly.writes[0]!.body).toMatchObject({ content: '@helper' });

    const none = setup('');
    await none.pullRequests.createThread('Web', 7, { content: '@helper hi' });
    expect(none.writes[0]!.body).toMatchObject({ comments: [{ content: '@helper hi' }] });
  });

  it('refuses, without sending, a comment that only exceeds the limit once mentions are expanded', async () => {
    const { pullRequests, writes } = setup();
    const content = '@helper '.repeat(18_000).trim(); // 143,999 characters as typed
    expect(content.length).toBeLessThanOrEqual(150_000);
    await expect(pullRequests.reply('Web', 7, 40, { content, parentCommentId: 1 })).rejects.toThrow(
      ValidationError,
    );
    await expect(pullRequests.createThread('Web', 7, { content })).rejects.toThrow(/too long/);
    expect(writes).toEqual([]);
  });
});

describe('MENTION_ALIASES configuration', () => {
  it('explains a malformed setting without echoing the value', () => {
    const attempt = () =>
      loadConfig({
        ADO_ORG: 'contoso',
        ADO_PROJECT: 'Web',
        MENTION_ALIASES: `contoso/helper=${ID}-x`,
      } as unknown as NodeJS.ProcessEnv);
    expect(attempt).toThrow(/MENTION_ALIASES: entry 1 is not organization\/alias=identity-guid/);
    expect(attempt).toThrow(expect.objectContaining({ message: expect.not.stringContaining(ID) }));
  });
});
