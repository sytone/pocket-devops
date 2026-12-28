import { describe, expect, it } from 'vitest';
import { AdoAuthError } from '../errors';
import {
  AZURE_DEVOPS_RESOURCE,
  AzCliTokenProvider,
  classifyAzFailure,
  MICROSOFT_GRAPH_RESOURCE,
  readUserFromJwt,
  resolveExpiry,
} from './az-cli-token-provider';
import type { CommandResult, CommandRunner } from './command-runner';

const jwt = (claims: Record<string, unknown>): string =>
  `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;

const runnerReturning = (result: Partial<CommandResult>): CommandRunner & { calls: string[][] } => {
  const calls: string[][] = [];
  return {
    calls,
    async run(command, args) {
      calls.push([command, ...args]);
      return { stdout: '', stderr: '', exitCode: 0, ...result };
    },
  };
};

describe('AzCliTokenProvider', () => {
  it('asks for a Microsoft Graph token only when built for Graph', async () => {
    const runner = runnerReturning({ stdout: JSON.stringify({ accessToken: jwt({}) }) });
    await new AzCliTokenProvider(runner, 'az', MICROSOFT_GRAPH_RESOURCE).getToken();
    expect(runner.calls[0]).toContain(MICROSOFT_GRAPH_RESOURCE);
    expect(runner.calls[0]).not.toContain(AZURE_DEVOPS_RESOURCE);
  });

  it('asks the CLI for an Azure DevOps token and maps the response', async () => {
    const runner = runnerReturning({
      stdout: JSON.stringify({
        accessToken: jwt({ upn: 'avery@contoso.com' }),
        expires_on: 1_900_000_000,
      }),
    });
    const token = await new AzCliTokenProvider(runner, 'az').getToken();

    expect(runner.calls[0]).toContain(AZURE_DEVOPS_RESOURCE);
    expect(token).toMatchObject({
      scheme: 'Bearer',
      expiresOn: 1_900_000_000_000,
      user: 'avery@contoso.com',
    });
  });

  it('turns a failed CLI run into an actionable auth error', async () => {
    const runner = runnerReturning({
      exitCode: 1,
      stderr: 'ERROR: Please run az login to setup account.',
    });
    await expect(new AzCliTokenProvider(runner).getToken()).rejects.toMatchObject({
      code: 'ADO_AUTH',
      hint: expect.stringContaining('az login'),
    });
  });

  it('rejects unreadable output and responses without a token', async () => {
    await expect(
      new AzCliTokenProvider(runnerReturning({ stdout: 'not json' })).getToken(),
    ).rejects.toBeInstanceOf(AdoAuthError);
    await expect(
      new AzCliTokenProvider(runnerReturning({ stdout: '{}' })).getToken(),
    ).rejects.toBeInstanceOf(AdoAuthError);
  });
});

describe('resolveExpiry', () => {
  it('prefers the epoch value', () => {
    expect(resolveExpiry({ accessToken: 'x', expires_on: '1900000000' })).toBe(1_900_000_000_000);
  });

  it('falls back to the local-time string, then to 30 minutes from now', () => {
    expect(resolveExpiry({ accessToken: 'x', expiresOn: '2030-01-02 03:04:05.000000' })).toBe(
      new Date('2030-01-02T03:04:05.000000').getTime(),
    );
    expect(resolveExpiry({ accessToken: 'x' }, 1_000)).toBe(1_000 + 30 * 60_000);
  });
});

describe('readUserFromJwt', () => {
  it('reads the first available identity claim', () => {
    expect(readUserFromJwt(jwt({ unique_name: 'a@b.c' }))).toBe('a@b.c');
    expect(readUserFromJwt(jwt({ name: 'Just A Name' }))).toBe('Just A Name');
  });

  it('returns undefined for malformed tokens', () => {
    expect(readUserFromJwt('nope')).toBeUndefined();
    expect(readUserFromJwt('a.!!!.c')).toBeUndefined();
  });
});

describe('classifyAzFailure', () => {
  const classify = (stderr: string, extra: Partial<CommandResult> = {}) =>
    classifyAzFailure({ stdout: '', stderr, exitCode: 1, ...extra });

  it('explains a missing CLI', () => {
    expect(classify('', { spawnError: 'spawn az ENOENT' }).hint).toMatch(/AZ_COMMAND/);
    expect(classify("'az' is not recognized as an internal or external command").message).toMatch(
      /could not be started/,
    );
  });

  it('explains a proxy or CA bundle problem', () => {
    expect(classify('SSLError: CERTIFICATE_VERIFY_FAILED').hint).toMatch(/HTTP\(S\)_PROXY/);
  });

  it('explains an expired sign-in', () => {
    expect(classify('AADSTS70043: The refresh token has expired').message).toMatch(/expired/);
  });

  it('falls back to the first line of the CLI output', () => {
    expect(classify('\nSomething odd happened\nmore').message).toBe(
      'Azure CLI failed: Something odd happened',
    );
  });
});
