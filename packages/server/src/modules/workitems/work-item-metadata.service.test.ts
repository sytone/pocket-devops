import { describe, expect, it, vi } from 'vitest';
import { CacheFactory } from '../../core/cache-policy';
import { CredentialScope } from '../../core/token/credential-scope';
import { WorkItemMetadataService } from './work-item-metadata.service';
import type { WorkItemGateway } from './work-item.gateway';

describe('WorkItemMetadataService tags', () => {
  it('reuses suggestions, and forgets only the saved project’s after a tag edit', async () => {
    const getTags = vi.fn(async (project: string) => [`${project}-tag`]);
    const scope = new CredentialScope({
      getToken: async () => ({ scheme: 'Bearer', value: 't', expiresOn: 0, subject: 'a:b' }),
      invalidate: () => {},
    });
    const service = new WorkItemMetadataService(
      { getTags } as unknown as WorkItemGateway,
      new CacheFactory(scope),
    );
    await service.getTags('Web');
    await service.getTags('Mobile');
    await service.getTags('Web');
    expect(getTags).toHaveBeenCalledTimes(2);

    service.forgetTags('Web');
    await service.getTags('Web');
    await service.getTags('Mobile');
    expect(getTags.mock.calls.map(([project]) => project)).toEqual(['Web', 'Mobile', 'Web']);
  });
});
