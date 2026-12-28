#!/usr/bin/env node
// Resolves the settings the helper scripts need exactly as the server does: real environment variables
// first, then the repository's .env (parsed by Node's own loader, like the server), then
// packages/shared/defaults.json. Relative DATA_DIR values are taken from the repository root.
//
// Imported by scripts/smoke.mjs; `node scripts/settings.mjs` prints the result as JSON for the
// PowerShell scripts (see Get-PocketSettings in common.ps1).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const defaults = JSON.parse(
  readFileSync(join(root, 'packages', 'shared', 'defaults.json'), 'utf8'),
);

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

export function loadSettings(env = process.env) {
  const envFile = join(root, '.env');
  if (env === process.env && existsSync(envFile)) process.loadEnvFile(envFile);

  const rawPort = text(env.PORT);
  const port = rawPort === undefined ? defaults.port : Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(
      `Invalid configuration: PORT must be a whole number from 1 to 65535 (got "${rawPort}").`,
    );

  return {
    root,
    port,
    dataDir: resolve(root, text(env.DATA_DIR) ?? defaults.dataDir),
    organization: text(env.ADO_ORG),
    project: text(env.ADO_PROJECT),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(loadSettings()));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
