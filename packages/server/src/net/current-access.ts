import { networkInterfaces } from 'node:os';
import type { AppConfig } from '../config/config';
import { buildAccessInfo, type AccessInfo } from './access-info';
import { readTunnelState } from './tunnel-state';

/** How to reach the app right now: this PC's addresses plus the Dev Tunnel, if one is being hosted. */
export function currentAccessInfo(
  config: Pick<AppConfig, 'host' | 'port' | 'dataDir'>,
  code: string,
): AccessInfo {
  return buildAccessInfo(config, code, networkInterfaces(), readTunnelState(config.dataDir)?.url);
}
