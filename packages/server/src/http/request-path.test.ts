import { describe, expect, it } from 'vitest';
import type { FastifyRequest } from 'fastify';
import { effectivePath, isApiRequest } from './request-path';

const req = (url: string, routed?: string) =>
  ({ url, routeOptions: { url: routed } }) as unknown as FastifyRequest;

describe('isApiRequest', () => {
  it('recognises plain API paths', () => {
    expect(isApiRequest(req('/api/workitems?x=1'))).toBe(true);
    expect(isApiRequest(req('/api'))).toBe(true);
  });

  it('sees through percent-encoding and case tricks', () => {
    expect(isApiRequest(req('/%61pi/workitems'))).toBe(true);
    expect(isApiRequest(req('/%41PI/workitems'))).toBe(true);
    expect(isApiRequest(req('/API/workitems'))).toBe(true);
  });

  it('trusts the routed pattern even when the URL looks harmless', () => {
    expect(isApiRequest(req('/something', '/api/workitems/:id'))).toBe(true);
  });

  it('fails closed on undecodable paths', () => {
    expect(isApiRequest(req('/%E0%A4%A'))).toBe(true);
  });

  it('leaves the web app and its assets alone', () => {
    expect(isApiRequest(req('/'))).toBe(false);
    expect(isApiRequest(req('/code/pr/12'))).toBe(false);
    expect(isApiRequest(req('/assets/app.js'))).toBe(false);
    expect(isApiRequest(req('/apiary'))).toBe(false);
  });
});

describe('effectivePath', () => {
  it('prefers the routed pattern, then the decoded path', () => {
    expect(effectivePath(req('/%61pi/session', '/api/session'))).toBe('/api/session');
    expect(effectivePath(req('/%61pi/session'))).toBe('/api/session');
    expect(effectivePath(req('/%zz'))).toBe('');
  });
});
