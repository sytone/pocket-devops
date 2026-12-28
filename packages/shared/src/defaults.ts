import defaults from '../defaults.json';

/**
 * Fallbacks for optional settings. The values live in packages/shared/defaults.json so the server, the
 * Vite dev proxy and the scripts (through scripts/settings.mjs) all read the same data.
 */
export const DEFAULT_PORT: number = defaults.port;

/** State directory (access code, session key, PID files, logs, tunnel state), relative to the repository root. */
export const DEFAULT_DATA_DIR: string = defaults.dataDir;
