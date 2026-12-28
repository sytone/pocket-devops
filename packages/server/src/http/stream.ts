import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import type { FastifyReply } from 'fastify';

export interface PipeOptions {
  /** Forces a download with this file name. */
  downloadAs?: string;
  /** Overrides the upstream content type. */
  contentType?: string;
  cacheControl?: string;
}

const ASCII_FALLBACK = /[^\x20-\x7e]|["\\;]/g;

export const contentDisposition = (kind: 'attachment' | 'inline', filename: string): string =>
  `${kind}; filename="${filename.replace(ASCII_FALLBACK, '_')}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

/** Headers for proxied, untrusted content: no sniffing (set globally), no script, no framing. */
export function applyInertHeaders(
  reply: FastifyReply,
  contentType: string,
  cacheControl = 'private, max-age=300',
): void {
  reply.header('Content-Type', contentType);
  reply.header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  reply.header('Cache-Control', cacheControl);
}

/**
 * Streams an upstream response to the browser. Everything proxied is untrusted content from
 * the user's own org, so it is served inert: no sniffing, no script, no framing.
 */
export function pipeUpstream(
  reply: FastifyReply,
  upstream: Response,
  options: PipeOptions = {},
): FastifyReply {
  const contentType =
    options.contentType ?? upstream.headers.get('content-type') ?? 'application/octet-stream';
  applyInertHeaders(reply, contentType, options.cacheControl);

  const length = upstream.headers.get('content-length');
  if (length && !upstream.headers.get('content-encoding')) reply.header('Content-Length', length);

  if (options.downloadAs)
    reply.header('Content-Disposition', contentDisposition('attachment', options.downloadAs));

  if (!upstream.body) return reply.send();
  return reply.send(Readable.fromWeb(upstream.body as WebReadableStream<Uint8Array>));
}
