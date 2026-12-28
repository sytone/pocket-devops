import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseTunnelUrl, readTunnelState, TUNNEL_STATE_FILE } from './tunnel-state';

describe('parseTunnelUrl', () => {
  it('keeps only the origin of a Dev Tunnels https URL', () => {
    expect(parseTunnelUrl('https://abc123-4747.uks1.devtunnels.ms/some/path?x=1')).toBe(
      'https://abc123-4747.uks1.devtunnels.ms',
    );
  });

  it.each([
    'http://abc.devtunnels.ms',
    'https://evil.example.com',
    'https://devtunnels.ms.evil.example.com',
    'not a url',
    '',
    42,
    undefined,
  ])('rejects %s', (value) => {
    expect(parseTunnelUrl(value)).toBeUndefined();
  });
});

describe('readTunnelState', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'pocket-tunnel-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('reads the tunnel URL the script recorded', () => {
    writeFileSync(
      join(dir, TUNNEL_STATE_FILE),
      JSON.stringify({ url: 'https://abc-4747.uks1.devtunnels.ms' }),
    );
    expect(readTunnelState(dir)).toEqual({ url: 'https://abc-4747.uks1.devtunnels.ms' });
  });

  it('reports no tunnel when the file is missing, corrupt, or holds a foreign URL', () => {
    expect(readTunnelState(dir)).toBeUndefined();
    writeFileSync(join(dir, TUNNEL_STATE_FILE), '{nope');
    expect(readTunnelState(dir)).toBeUndefined();
    writeFileSync(
      join(dir, TUNNEL_STATE_FILE),
      JSON.stringify({ url: 'https://evil.example.com' }),
    );
    expect(readTunnelState(dir)).toBeUndefined();
  });
});
