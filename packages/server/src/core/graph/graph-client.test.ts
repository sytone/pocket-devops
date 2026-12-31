import { describe, expect, it, vi, type Mock } from 'vitest';
import { DirectoryError } from '../errors';
import type { AccessToken, TokenProvider } from '../token/token-provider';
import { FetchGraphClient, GRAPH_API_BASE } from './graph-client';

const SECRET = 'graph-token-value';

function tokens(): TokenProvider & { invalidate: Mock<() => void> } {
  return {
    getToken: async (): Promise<AccessToken> => ({
      scheme: 'Bearer',
      value: SECRET,
      expiresOn: Date.now() + 3_600_000,
    }),
    invalidate: vi.fn(),
  };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

describe('FetchGraphClient', () => {
  it('sends its own bearer token to the fixed Graph API only', async () => {
    const fetch = vi.fn(async () => json({ id: '1' }));
    const client = new FetchGraphClient(tokens(), { fetch });
    await client.get('me?$select=id');
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${GRAPH_API_BASE}me?$select=id`);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${SECRET}`);
    expect(init.redirect).toBe('error');
  });

  it('refuses links outside the Graph API without sending anything', async () => {
    const fetch = vi.fn(async () => json({}));
    const client = new FetchGraphClient(tokens(), { fetch });
    for (const link of [
      'https://example.com/v1.0/users',
      'https://graph.microsoft.com.example.com/v1.0/users',
      'https://graph.microsoft.com/beta/users',
      'http://graph.microsoft.com/v1.0/users',
    ])
      await expect(client.get(link)).rejects.toThrow(/outside its API/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('waits as told when throttled, then gives up with a message that holds no token', async () => {
    const sleep = vi.fn(async () => {});
    const fetch = vi.fn(async () => json({}, 429, { 'retry-after': '3' }));
    const client = new FetchGraphClient(tokens(), { fetch, sleep, maxAttempts: 3 });
    const error = await client.get('me').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DirectoryError);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[3000], [3000]]);
    expect(
      JSON.stringify({ m: (error as Error).message, h: (error as DirectoryError).hint }),
    ).not.toContain(SECRET);
  });

  it('refreshes a rejected token once, then reports a permissions problem', async () => {
    const provider = tokens();
    const fetch = vi.fn(async () => json({}, 401));
    const client = new FetchGraphClient(provider, { fetch });
    await expect(client.get('me')).rejects.toThrow(/did not allow/);
    expect(provider.invalidate).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('turns an Azure CLI failure into a directory error', async () => {
    const client = new FetchGraphClient(
      { getToken: () => Promise.reject(new Error('az exploded')), invalidate: () => {} },
      { fetch: vi.fn() },
    );
    await expect(client.get('me')).rejects.toMatchObject({
      code: 'DIRECTORY_UNAVAILABLE',
      message: expect.stringContaining('Azure CLI'),
    });
  });
});
