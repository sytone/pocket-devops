import type { FastifyRequest } from 'fastify';

/** Decoded, lower-cased path of the request URL, or undefined when it is not valid percent-encoding. */
function decodedPath(url: string): string | undefined {
  const raw = url.split('?', 1)[0] ?? '';
  try {
    return decodeURIComponent(raw).toLowerCase();
  } catch {
    return undefined;
  }
}

/**
 * The route the request resolved to. Fastify decodes percent-encoding before routing, so
 * `/%61pi/x` reaches the `/api/x` handler: security decisions must use this (or the decoded path),
 * never the raw URL.
 */
export function effectivePath(request: FastifyRequest): string {
  return request.routeOptions?.url ?? decodedPath(request.url) ?? '';
}

/**
 * True for anything that is, or could be, an API route. Fails closed: a path that cannot be
 * decoded counts as API, so it is never served without checks.
 */
export function isApiRequest(request: FastifyRequest): boolean {
  const routed = request.routeOptions?.url?.toLowerCase();
  if (routed && (routed === '/api' || routed.startsWith('/api/'))) return true;

  const decoded = decodedPath(request.url);
  return decoded === undefined || decoded === '/api' || decoded.startsWith('/api/');
}
