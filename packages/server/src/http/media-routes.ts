import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppError, ValidationError } from '../core/errors';
import type { AdoEndpoints } from '../core/http/ado-endpoints';
import type { AdoHttp, AdoRequest } from '../core/http/ado-http';
import type { CredentialScope } from '../core/token/credential-scope';
import { parseInput } from '../core/validation';
import { noTraffic, type TrafficRecorder } from '../traffic/traffic-recorder';
import { etagOf, type AvatarCache, type CachedMedia } from './avatar-cache';
import { applyInertHeaders, pipeUpstream } from './stream';

const querySchema = z.object({
  url: z.string().min(1).max(2000),
  name: z.string().max(260).optional(),
});

const INLINE_TYPES = /^image\/(png|jpe?g|gif|webp|bmp|svg\+xml)/i;
/**
 * The browser keeps pictures but asks every time (a cheap 304 from this server's memory, no Azure DevOps
 * call), so the server's window and "Refresh saved details" decide freshness, not a browser max-age.
 */
const AVATAR_CACHE_CONTROL = 'private, no-cache';
/** No real profile picture comes close; anything larger is refused rather than buffered. */
export const MAX_AVATAR_BYTES = 1024 * 1024;

export interface MediaRouteDeps {
  http: AdoHttp;
  endpoints: AdoEndpoints;
  avatars: AvatarCache;
  scope: CredentialScope;
  traffic?: TrafficRecorder;
  now?: () => number;
}

/** Profile pictures only, judged by the path: a query string mentioning the path does not count. */
export function isAvatarUrl(raw: string): boolean {
  try {
    return /\/_apis\/graphprofile\/memberavatars\/[^/]+$/i.test(new URL(raw).pathname);
  } catch {
    return false;
  }
}

/**
 * Authenticated pass-through for images and attachments that Azure DevOps only serves with
 * credentials (avatars, inline description images, work item attachments). Only profile pictures are
 * cached (see AvatarCache); everything else is streamed as before.
 */
export function registerMediaRoutes(app: FastifyInstance, deps: MediaRouteDeps): void {
  const { http, endpoints } = deps;
  app.get('/api/media', async (request, reply) => {
    const { url, name } = parseInput(querySchema, request.query);
    if (!endpoints.isTrustedMediaUrl(url))
      throw new ValidationError('That media URL is not allowed.');

    if (isAvatarUrl(url)) return sendAvatar(deps, url, request, reply);

    const upstream = await http.raw({
      url,
      apiVersion: /[?&]api-version=/i.test(url) ? null : undefined,
      timeoutMs: 60_000,
    });
    const type = upstream.headers.get('content-type') ?? '';
    return pipeUpstream(reply, upstream, {
      downloadAs: INLINE_TYPES.test(type) ? undefined : (name ?? 'download'),
    });
  });
}

async function sendAvatar(
  deps: MediaRouteDeps,
  url: string,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply> {
  const traffic = deps.traffic ?? noTraffic;
  const now = deps.now ?? Date.now;
  const observation = { kind: 'avatar', method: 'GET', accept: '*/*', url } as const;

  const key = `${await deps.scope.key()}|${url}`;
  const { media, hit } = await deps.avatars.getOrLoad(key, async () => {
    const started = now();
    let status: number | undefined;
    let attempts = 0;
    const upstreamRequest: AdoRequest = {
      url,
      apiVersion: null,
      timeoutMs: 60_000,
      untracked: true,
      onAttempts: (sent) => (attempts = sent),
    };
    try {
      const upstream = await deps.http.raw(upstreamRequest);
      status = upstream.status;
      const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream';
      const body = await readCapped(upstream, MAX_AVATAR_BYTES);
      const isImage = INLINE_TYPES.test(contentType);
      // Anything but a picture (a sign-in or error page) is a failure, not a stable answer.
      traffic.record({
        ...observation,
        outcome: isImage ? 'network' : 'error',
        status,
        result: isImage ? body : undefined,
        bytes: body.byteLength,
        durationMs: now() - started,
        attempts,
      });
      const loaded: CachedMedia = { body, contentType, etag: etagOf(body) };
      return { media: loaded, cacheable: isImage };
    } catch (error) {
      traffic.record({
        ...observation,
        outcome: 'error',
        status: error instanceof AppError ? error.status : status,
        durationMs: now() - started,
        attempts,
      });
      throw error;
    }
  });
  if (hit) traffic.record({ ...observation, outcome: 'hit' });

  if (!INLINE_TYPES.test(media.contentType)) {
    // Not a picture (an error page, say): pass it on once, let nobody keep it.
    applyInertHeaders(reply, media.contentType, 'no-store');
    return reply.send(media.body);
  }
  applyInertHeaders(reply, media.contentType, AVATAR_CACHE_CONTROL);
  reply.header('ETag', media.etag);
  if (request.headers['if-none-match'] === media.etag) return reply.code(304).send();
  return reply.send(media.body);
}

/** Reads a whole body, refusing (without buffering further) one larger than `max` bytes. */
async function readCapped(response: Response, max: number): Promise<Buffer> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) {
    await response.body?.cancel();
    throw tooLarge();
  }
  if (!response.body) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

const tooLarge = () =>
  new AppError(502, 'MEDIA_TOO_LARGE', 'That profile picture is unexpectedly large.');
