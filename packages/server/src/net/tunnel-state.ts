import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** What `scripts\tunnel.ps1` records about the Dev Tunnel it is hosting. */
export interface TunnelState {
  /** Public https URL of the tunnel, without a trailing slash. */
  url: string;
}

export const TUNNEL_STATE_FILE = 'tunnel.json';

const DEV_TUNNEL_HOST = /\.devtunnels\.ms$/i;

/** Accepts only an https Dev Tunnels origin, so a tampered state file cannot point the QR code elsewhere. */
export function parseTunnelUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !DEV_TUNNEL_HOST.test(url.hostname)) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

/** Reads the state file the tunnel script leaves in the data directory; absent or invalid means no tunnel. */
export function readTunnelState(dataDir: string): TunnelState | undefined {
  const file = join(dataDir, TUNNEL_STATE_FILE);
  if (!existsSync(file)) return undefined;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    const url = parseTunnelUrl((parsed as { url?: unknown } | null)?.url);
    return url ? { url } : undefined;
  } catch {
    return undefined;
  }
}
