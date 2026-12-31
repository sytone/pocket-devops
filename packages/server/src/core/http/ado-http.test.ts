import { describe, expect, it, vi, type Mock } from 'vitest';
import { AdoApiError, AdoAuthError, type AppError } from '../errors';
import type { TrafficObservation } from '../../traffic/traffic-recorder';
import type { AccessToken, TokenProvider } from '../token/token-provider';
import { FetchAdoHttp } from './ado-http';

const token: AccessToken = { scheme: 'Bearer', value: 'tok', expiresOn: Date.now() + 3_600_000 };

function setup(responses: Array<Response | Error>, options: { maxAttempts?: number } = {}) {
  const observed: TrafficObservation[] = [];
  const tokens: TokenProvider & { invalidate: Mock<() => void> } = {
    getToken: vi.fn().mockResolvedValue(token),
    invalidate: vi.fn(),
  };
  const queue = [...responses];
  const fetchImpl = vi.fn(async () => {
    const next = queue.shift();
    if (!next) throw new Error('no more responses queued');
    if (next instanceof Error) throw next;
    return next;
  });
  const sleep = vi.fn().mockResolvedValue(undefined);
  const http = new FetchAdoHttp(tokens, {
    fetchImpl: fetchImpl as unknown as typeof fetch,
    sleep,
    traffic: { record: (o) => void observed.push(o), close: async () => {} },
    ...options,
  });
  return { http, tokens, fetchImpl, sleep, observed };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

describe('FetchAdoHttp', () => {
  it('sends the bearer token, api version and query parameters', async () => {
    const { http, fetchImpl } = setup([json({ ok: true })]);
    await http.json({
      url: 'https://dev.azure.com/contoso/FabrikamWeb/_apis/x',
      query: { a: 1, skip: undefined, flag: true },
    });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://dev.azure.com/contoso/FabrikamWeb/_apis/x?a=1&flag=true&api-version=7.1',
    );
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('honours an explicit api version and omits it when null', async () => {
    const { http, fetchImpl } = setup([json({}), json({})]);
    await http.json({ url: 'https://h/x', apiVersion: '7.1-preview.1' });
    await http.json({ url: 'https://h/x', apiVersion: null });

    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toContain(
      'api-version=7.1-preview.1',
    );
    expect((fetchImpl.mock.calls[1] as unknown as [string])[0]).not.toContain('api-version');
  });

  it('serialises bodies with the requested content type', async () => {
    const { http, fetchImpl } = setup([json({})]);
    await http.json({
      url: 'https://h/x',
      method: 'PATCH',
      body: [{ op: 'add' }],
      contentType: 'application/json-patch+json',
    });

    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.method).toBe('PATCH');
    expect(init.body).toBe('[{"op":"add"}]');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe(
      'application/json-patch+json',
    );
  });

  it('retries an expired token once, then reports an auth error', async () => {
    const recovered = setup([new Response('', { status: 401 }), json({ ok: 1 })]);
    await expect(recovered.http.json({ url: 'https://h/x' })).resolves.toEqual({ ok: 1 });
    expect(recovered.tokens.invalidate).toHaveBeenCalledTimes(1);

    const rejected = setup([new Response('', { status: 401 }), new Response('', { status: 401 })]);
    await expect(rejected.http.json({ url: 'https://h/x' })).rejects.toBeInstanceOf(AdoAuthError);
  });

  it('treats an HTML sign-in page as an auth problem even with status 200', async () => {
    const { http } = setup([
      new Response('<!DOCTYPE html><html>Sign in</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
    ]);
    await expect(http.json({ url: 'https://h/x' })).rejects.toMatchObject({ code: 'ADO_AUTH' });
  });

  it('retries throttling and transient GET failures with back-off', async () => {
    const { http, sleep } = setup([
      new Response('', { status: 429, headers: { 'retry-after': '2' } }),
      new Response('', { status: 503 }),
      json({ done: true }),
    ]);
    await expect(http.json({ url: 'https://h/x' })).resolves.toEqual({ done: true });
    expect(sleep).toHaveBeenNthCalledWith(1, 2_000);
    expect(sleep).toHaveBeenNthCalledWith(2, 500);
  });

  it('does not retry a failed write that may have been applied', async () => {
    const { http, fetchImpl } = setup([new Response('', { status: 503 })]);
    await expect(
      http.json({ url: 'https://h/x', method: 'POST', body: {} }),
    ).rejects.toBeInstanceOf(AdoApiError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('retries network errors for GET only', async () => {
    const get = setup([new Error('ECONNRESET'), json({ ok: true })]);
    await expect(get.http.json({ url: 'https://h/x' })).resolves.toEqual({ ok: true });

    const post = setup([new Error('ECONNRESET')]);
    await expect(
      post.http.json({ url: 'https://h/x', method: 'POST', body: {} }),
    ).rejects.toMatchObject({ code: 'ADO_UNREACHABLE' });
  });

  it('maps upstream error statuses to our own codes and surfaces the message', async () => {
    const { http } = setup([
      json(
        {
          message: 'TF401019: The Git repository does not exist',
          typeKey: 'GitRepositoryNotFoundException',
        },
        404,
      ),
    ]);
    const error = await http.json({ url: 'https://h/x' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AdoApiError);
    expect(error).toMatchObject({
      status: 404,
      code: 'ADO_NOT_FOUND',
      upstreamCode: 'GitRepositoryNotFoundException',
    });
    expect((error as AppError).message).toContain('TF401019');
  });

  it('maps unexpected upstream statuses to 502', async () => {
    const { http } = setup([new Response('nope', { status: 500 })], { maxAttempts: 1 });
    await expect(http.json({ url: 'https://h/x' })).rejects.toMatchObject({
      status: 502,
      code: 'ADO_ERROR',
    });
  });

  it('returns undefined for an empty body and exposes headers', async () => {
    const { http } = setup([
      new Response('', { status: 200, headers: { 'x-ms-continuationtoken': 'abc' } }),
    ]);
    const result = await http.jsonWithHeaders({ url: 'https://h/x' });
    expect(result.data).toBeUndefined();
    expect(result.headers.get('x-ms-continuationtoken')).toBe('abc');
  });

  describe('timeouts on streamed responses', () => {
    const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    it('stops counting once headers arrive, so a long download is not cut off', async () => {
      const { http, fetchImpl } = setup([new Response('payload')]);
      await http.raw({ url: 'https://h/x', timeoutMs: 20 });
      await delay(60);

      const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
      expect(init.signal?.aborted).toBe(false);
    });

    it('still gives up when the server never answers', async () => {
      const tokens: TokenProvider = { getToken: async () => token, invalidate: () => undefined };
      const never = vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
          }),
      );
      const http = new FetchAdoHttp(tokens, {
        fetchImpl: never as unknown as typeof fetch,
        maxAttempts: 1,
      });

      await expect(http.raw({ url: 'https://h/x', timeoutMs: 20 })).rejects.toMatchObject({
        code: 'ADO_UNREACHABLE',
      });
    });
  });

  describe('traffic observations', () => {
    const url = 'https://dev.azure.com/contoso/FabrikamWeb/_apis/wit/wiql';

    it('reports an answer once, with the final URL, body, representation and the body it returned', async () => {
      const { http, observed } = setup([json({ n: 1 })]);
      await http.json({ url, method: 'POST', body: { query: 'q' } });
      expect(observed).toEqual([
        expect.objectContaining({
          outcome: 'network',
          kind: 'json',
          accept: 'application/json',
          method: 'POST',
          url: `${url}?api-version=7.1`,
          body: { query: 'q' },
          status: 200,
          result: '{"n":1}',
        }),
      ]);
    });

    it('reports a failure as an error with the status the caller sees, after retries', async () => {
      const { http, observed } = setup([json({ message: 'gone' }, 404)]);
      await expect(http.json({ url })).rejects.toBeInstanceOf(AdoApiError);
      expect(observed).toEqual([expect.objectContaining({ outcome: 'error', status: 404 })]);
    });

    it('records a sign-in page or unreadable JSON as a failure without a result fingerprint', async () => {
      const page = new Response('<html>sign in</html>', {
        headers: { 'content-type': 'text/html' },
      });
      const { http, observed } = setup([page, new Response('{not json', { status: 200 })]);
      await expect(http.json({ url })).rejects.toBeInstanceOf(AdoAuthError);
      await expect(http.json({ url })).rejects.toMatchObject({ code: 'ADO_BAD_RESPONSE' });
      expect(observed).toHaveLength(2);
      for (const o of observed) {
        expect(o).toMatchObject({ outcome: 'error', attempts: 1 });
        expect(o.result).toBeUndefined();
      }
    });

    it('counts HTTP attempts, retries included, separately from the one logical call', async () => {
      const { http, observed } = setup([json({}, 503), json({}, 503), json({ ok: 1 })]);
      await http.json({ url });
      expect(observed).toEqual([expect.objectContaining({ outcome: 'network', attempts: 3 })]);
    });

    it('records zero attempts when the credential fails before anything is sent', async () => {
      const { http, tokens, fetchImpl, observed } = setup([]);
      vi.mocked(tokens.getToken).mockRejectedValueOnce(new AdoAuthError('signed out'));
      await expect(http.json({ url })).rejects.toBeInstanceOf(AdoAuthError);
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(observed).toEqual([expect.objectContaining({ outcome: 'error', attempts: 0 })]);
    });

    it('does not buffer streams: raw answers are recorded unmeasured with their declared size', async () => {
      const { http, observed } = setup([
        new Response('abc', { headers: { 'content-length': '3' } }),
      ]);
      const response = await http.raw({ url });
      expect(await response.text()).toBe('abc');
      expect(observed[0]).toMatchObject({ outcome: 'network', kind: 'raw', bytes: 3 });
      expect(observed[0]!.result).toBeUndefined();
    });

    it('leaves untracked requests to their caller', async () => {
      const { http, observed } = setup([json({})]);
      await http.json({ url, untracked: true });
      expect(observed).toEqual([]);
    });
  });
});
