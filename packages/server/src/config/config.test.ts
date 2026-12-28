import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSettings } from '../../../../scripts/settings.mjs';
import { loadConfig } from './config';

const required = { ADO_ORG: 'contoso', ADO_PROJECT: 'Fabrikam Web' };
const load = (env: Record<string, string>) =>
  loadConfig({ ...required, ...env } as unknown as NodeJS.ProcessEnv);

describe('loadConfig', () => {
  it('reads the required organization and project and applies the other defaults', () => {
    const config = load({});
    expect(config).toMatchObject({
      organization: 'contoso',
      defaultProject: 'Fabrikam Web',
      port: 4747,
      host: '0.0.0.0',
      azCommand: 'az',
      trustProxy: 'loopback',
      logLevel: 'info',
    });
    expect(config.pat).toBeUndefined();
  });

  it('has no built-in organization or project and explains how to set them', () => {
    const attempt = () => loadConfig({} as NodeJS.ProcessEnv);
    expect(attempt).toThrow(/ADO_ORG: is required/);
    expect(attempt).toThrow(/ADO_PROJECT: is required/);
    expect(attempt).toThrow(/\.env\.example/);
    expect(() =>
      loadConfig({ ADO_ORG: ' ', ADO_PROJECT: '' } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/ADO_ORG: is required[\s\S]*ADO_PROJECT: is required/);
  });

  it('rejects an organization URL or a project path', () => {
    expect(() => load({ ADO_ORG: 'https://dev.azure.com/contoso' })).toThrow(/ADO_ORG/);
    expect(() => load({ ADO_ORG: '-contoso' })).toThrow(/ADO_ORG/);
    expect(() => load({ ADO_PROJECT: 'contoso/Web' })).toThrow(/ADO_PROJECT/);
    expect(() => load({ ADO_PROJECT: '   ' })).toThrow(/ADO_PROJECT/);
  });

  it('reads overrides and coerces types', () => {
    const config = load({
      ADO_ORG: 'fabrikam',
      PORT: '8080',
      TRUST_PROXY: 'false',
      ACCESS_CODE: 'abcdefgh12',
      ADO_PAT: 'secret',
      DATA_DIR: 'C:\\data',
    });
    expect(config).toMatchObject({
      organization: 'fabrikam',
      port: 8080,
      trustProxy: false,
      accessCodeOverride: 'abcdefgh12',
      pat: 'secret',
    });
  });

  it('treats a blank PAT as not set', () => {
    expect(load({ ADO_PAT: '   ' }).pat).toBeUndefined();
  });

  it('explains invalid settings', () => {
    expect(() => load({ PORT: '99999' })).toThrow(/PORT/);
    expect(() => load({ ACCESS_CODE: 'short' })).toThrow(/ACCESS_CODE/);
  });

  it('resolves PORT and DATA_DIR exactly like scripts/settings.mjs, which the scripts and dev proxy use', () => {
    const cases: Record<string, string>[] = [
      {},
      { PORT: '5555', DATA_DIR: 'state' },
      { PORT: ' ', DATA_DIR: '' },
    ];
    for (const env of cases) {
      const config = load(env);
      const settings = loadSettings({ ...required, ...env } as unknown as NodeJS.ProcessEnv);
      expect(settings).toMatchObject({ port: config.port, dataDir: config.dataDir });
    }
    expect(load({ DATA_DIR: 'state' }).dataDir).toBe(join(loadSettings({}).root, 'state'));
  });

  it('reads the org chart default: off unless set, normalized, and validated', () => {
    expect(load({}).directoryRoot).toBe('off');
    expect(load({ DIRECTORY_ROOT: ' Me ' }).directoryRoot).toBe('me');
    expect(load({ DIRECTORY_ROOT: 'Lead@Contoso.com' }).directoryRoot).toBe('lead@contoso.com');
    expect(() => load({ DIRECTORY_ROOT: 'https://example.com' })).toThrow(/DIRECTORY_ROOT/);
  });
});
