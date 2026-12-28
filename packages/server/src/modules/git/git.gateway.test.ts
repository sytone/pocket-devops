import { describe, expect, it } from 'vitest';
import { AdoEndpoints } from '../../core/http/ado-endpoints';
import type { AdoHttp, AdoRequest } from '../../core/http/ado-http';
import { GitGateway } from './git.gateway';
import type { RawChangeList, RawGitChange } from './raw-types';

const change = (n: number): RawGitChange => ({
  changeType: 'edit',
  item: { objectId: `o${n}`, path: `/f${n}.ts` },
});

/** Fake Azure DevOps that serves `total` changes honouring `top`/`skip` but never more than `cap` per page. */
function setup(total: number, cap = 100) {
  const calls: AdoRequest[] = [];
  const http = {
    json: async (request: AdoRequest): Promise<RawChangeList> => {
      calls.push(request);
      const skip = Number(request.query?.skip ?? 0);
      const top = Math.min(Number(request.query?.top ?? cap), cap);
      const changes = Array.from({ length: Math.max(0, Math.min(top, total - skip)) }, (_, i) =>
        change(skip + i),
      );
      return { changes, changeCounts: { Edit: total } };
    },
  } as unknown as AdoHttp;
  return { gateway: new GitGateway(http, new AdoEndpoints('o')), calls };
}

describe('GitGateway.getCommitChanges', () => {
  it('uses top/skip, which Azure DevOps honours (it ignores $top here)', async () => {
    const { gateway, calls } = setup(3);
    await gateway.getCommitChanges('p', 'r', 'abc', 1000);
    expect(calls[0]?.query).toEqual({ top: 500, skip: 0 });
  });

  it('pages through commits larger than the server page size', async () => {
    const { gateway, calls } = setup(250, 100);
    const result = await gateway.getCommitChanges('p', 'r', 'abc', 1000);

    expect(result.changes).toHaveLength(250);
    expect(result.allChangesIncluded).toBe(true);
    expect(calls.map((c) => c.query?.skip)).toEqual([0, 100, 200]);
  });

  it('stops at the cap and says the list is truncated', async () => {
    const { gateway } = setup(2500, 500);
    const result = await gateway.getCommitChanges('p', 'r', 'abc', 1000);

    expect(result.changes).toHaveLength(1000);
    expect(result.allChangesIncluded).toBe(false);
  });

  it('handles an empty commit', async () => {
    const { gateway } = setup(0);
    await expect(gateway.getCommitChanges('p', 'r', 'abc', 1000)).resolves.toEqual({
      changes: [],
      allChangesIncluded: true,
    });
  });
});
