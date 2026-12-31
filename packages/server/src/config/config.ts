import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  ADO_ORGANIZATION_NAME,
  DEFAULT_DATA_DIR,
  DEFAULT_PORT,
  normalizeOrgChartRoot,
  ORG_CHART_OFF,
  parseMentionAliases,
  type MentionAlias,
} from '@pocket/shared';
import { z } from 'zod';
import { findRepoRoot } from './paths';

/** The traffic history rotates through this many files; the oldest is deleted. */
const TRAFFIC_LOG_FILES = 4;

const SETUP_HINT =
  'Copy .env.example to .env and set ADO_ORG and ADO_PROJECT (or set them as environment variables).';

/** A blank value (`ADO_ORG=` straight from .env.example) counts as not set, as in scripts/settings.mjs. */
const blankAsUnset = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema,
  );

const envSchema = z.object({
  /** The organization in https://dev.azure.com/{organization}. Required: there is deliberately no default. */
  ADO_ORG: blankAsUnset(
    z
      .string({ error: (issue) => (issue.input === undefined ? 'is required' : undefined) })
      .trim()
      .regex(
        ADO_ORGANIZATION_NAME,
        'must be an Azure DevOps organization name (letters, digits and hyphens), not a URL',
      ),
  ),
  /** The project the app opens on. Required; any other project can be picked in Settings. */
  ADO_PROJECT: blankAsUnset(
    z
      .string({ error: (issue) => (issue.input === undefined ? 'is required' : undefined) })
      .trim()
      .max(64)
      .refine((value) => !/[\\/:*?"<>|]/.test(value), 'must be a project name, not a URL or path'),
  ),
  HOST: z.string().trim().min(1).default('0.0.0.0'),
  PORT: blankAsUnset(z.coerce.number().int().min(1).max(65535).default(DEFAULT_PORT)),
  /** Optional PAT. When absent the Azure CLI session is used. */
  ADO_PAT: z.string().trim().optional(),
  AZ_COMMAND: z.string().trim().min(1).default('az'),
  /** Overrides the generated access code. */
  ACCESS_CODE: z.string().trim().min(8).optional(),
  DATA_DIR: blankAsUnset(z.string().trim().optional()),
  WEB_DIR: blankAsUnset(z.string().trim().optional()),
  /**
   * Which peers may set X-Forwarded-* headers. `loopback` (the default) trusts only a proxy or tunnel client
   * running on this PC, which is what a dev tunnel is; devices on the network cannot spoof their address.
   */
  TRUST_PROXY: z
    .enum(['loopback', 'true', 'false'])
    .default('loopback')
    .transform((v): boolean | 'loopback' => (v === 'loopback' ? v : v === 'true')),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Local, sanitized history of Azure DevOps traffic in DATA_DIR/traffic (see README). */
  TRAFFIC_LOG: blankAsUnset(z.enum(['on', 'off']).default('on')),
  /** Org-scoped mention aliases, `organization/alias=identity-guid` (see README). */
  MENTION_ALIASES: z.string().optional(),
  /** What "Assign to" offers from the org chart until Settings says otherwise: off, me, or a manager. */
  DIRECTORY_ROOT: blankAsUnset(
    z
      .string()
      .default(ORG_CHART_OFF)
      .transform((value, ctx) => {
        const root = normalizeOrgChartRoot(value);
        if (root) return root;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'must be off, me, an email address or an Entra object id',
        });
        return z.NEVER;
      }),
  ),
  /** Upper bound for the whole traffic history, in MB, across its rotated files. */
  TRAFFIC_LOG_MAX_MB: blankAsUnset(z.coerce.number().int().min(1).max(1024).default(20)),
});

export interface AppConfig {
  organization: string;
  defaultProject: string;
  host: string;
  port: number;
  pat?: string;
  azCommand: string;
  accessCodeOverride?: string;
  dataDir: string;
  webDir: string;
  trustProxy: boolean | 'loopback';
  logLevel: z.infer<typeof envSchema>['LOG_LEVEL'];
  trafficLog: { enabled: boolean; maxBytes: number; files: number };
  /** Mention aliases for `organization` only; entries for other organizations are dropped. */
  mentionAliases: MentionAlias[];
  /** Default org chart root for "Assign to": `off`, `me`, an address or an Entra object id. */
  directoryRoot: string;
  version: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, version = '1.0.0'): AppConfig {
  const root = findRepoRoot();
  const envFile = join(root, '.env');
  if (env === process.env && existsSync(envFile)) process.loadEnvFile(envFile);

  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid configuration:\n${problems}\n${SETUP_HINT}`);
  }
  const e = parsed.data;
  let mentionAliases: MentionAlias[];
  try {
    mentionAliases = parseMentionAliases(e.MENTION_ALIASES, e.ADO_ORG);
  } catch (error) {
    throw new Error(`Invalid configuration:\n  MENTION_ALIASES: ${(error as Error).message}`);
  }
  return {
    organization: e.ADO_ORG,
    defaultProject: e.ADO_PROJECT,
    host: e.HOST,
    port: e.PORT,
    pat: e.ADO_PAT || undefined,
    azCommand: e.AZ_COMMAND,
    accessCodeOverride: e.ACCESS_CODE,
    // Relative paths are taken from the repository root, as scripts/settings.mjs does, whatever the cwd.
    dataDir: resolve(root, e.DATA_DIR ?? DEFAULT_DATA_DIR),
    webDir: resolve(root, e.WEB_DIR ?? join('packages', 'web', 'dist')),
    trustProxy: e.TRUST_PROXY,
    logLevel: e.LOG_LEVEL,
    trafficLog: {
      enabled: e.TRAFFIC_LOG === 'on',
      maxBytes: e.TRAFFIC_LOG_MAX_MB * 1024 * 1024,
      files: TRAFFIC_LOG_FILES,
    },
    mentionAliases,
    directoryRoot: e.DIRECTORY_ROOT,
    version,
  };
}
