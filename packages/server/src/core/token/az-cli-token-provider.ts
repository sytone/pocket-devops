import { AdoAuthError } from '../errors';
import type { CommandResult, CommandRunner } from './command-runner';
import type { AccessToken, TokenProvider } from './token-provider';

/** Well-known application id of Azure DevOps. */
export const AZURE_DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';
/** Microsoft Graph, used only to read the org chart. Its tokens are never sent to Azure DevOps. */
export const MICROSOFT_GRAPH_RESOURCE = 'https://graph.microsoft.com';

interface AzTokenResponse {
  accessToken: string;
  expiresOn?: string;
  expires_on?: number | string;
}

/** Fetches tokens for one resource (Azure DevOps unless told otherwise) from the signed-in Azure CLI session. */
export class AzCliTokenProvider implements TokenProvider {
  constructor(
    private readonly runner: CommandRunner,
    private readonly azCommand = 'az',
    private readonly resource = AZURE_DEVOPS_RESOURCE,
  ) {}

  async getToken(): Promise<AccessToken> {
    const result = await this.runner.run(this.azCommand, [
      'account',
      'get-access-token',
      '--resource',
      this.resource,
      '--output',
      'json',
    ]);
    if (result.exitCode !== 0) throw classifyAzFailure(result);

    let parsed: AzTokenResponse;
    try {
      parsed = JSON.parse(result.stdout) as AzTokenResponse;
    } catch (error) {
      throw new AdoAuthError('Azure CLI returned an unreadable token response.', undefined, {
        cause: error,
      });
    }
    if (!parsed.accessToken) throw new AdoAuthError('Azure CLI did not return an access token.');

    return {
      scheme: 'Bearer',
      value: parsed.accessToken,
      expiresOn: resolveExpiry(parsed),
      user: readUserFromJwt(parsed.accessToken),
      subject: readSubjectFromJwt(parsed.accessToken),
    };
  }

  invalidate(): void {
    // Stateless: caching is layered on top by CachingTokenProvider.
  }
}

export function resolveExpiry(
  { expires_on, expiresOn }: AzTokenResponse,
  now = Date.now(),
): number {
  const epochSeconds = Number(expires_on);
  if (Number.isFinite(epochSeconds) && epochSeconds > 0) return epochSeconds * 1000;
  // Older CLIs only return a local-time string such as "2026-12-24 22:00:00.000000".
  const parsed = expiresOn ? new Date(expiresOn.replace(' ', 'T')).getTime() : NaN;
  return Number.isFinite(parsed) ? parsed : now + 30 * 60_000;
}

function readClaims(jwt: string): Record<string, unknown> | undefined {
  try {
    const payload = jwt.split('.')[1];
    if (!payload) return undefined;
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
  } catch {
    return undefined;
  }
}

export function readUserFromJwt(jwt: string): string | undefined {
  const claims = readClaims(jwt);
  const value = claims?.upn ?? claims?.unique_name ?? claims?.preferred_username ?? claims?.name;
  return typeof value === 'string' ? value : undefined;
}

/** `tenant:object-id` from the token's `tid` and `oid` claims; undefined unless both are present. */
export function readSubjectFromJwt(jwt: string): string | undefined {
  const claims = readClaims(jwt);
  const { tid, oid } = claims ?? {};
  return typeof tid === 'string' && tid && typeof oid === 'string' && oid
    ? `${tid.toLowerCase()}:${oid.toLowerCase()}`
    : undefined;
}

export function classifyAzFailure(result: CommandResult): AdoAuthError {
  const detail = (result.spawnError ?? result.stderr).trim();
  const firstLine = detail.split(/\r?\n/).find((line) => line.trim()) ?? 'Unknown Azure CLI error.';

  if (result.spawnError || /is not recognized|command not found|ENOENT/i.test(detail)) {
    return new AdoAuthError(
      'The Azure CLI could not be started on the host PC.',
      'Install the Azure CLI or set AZ_COMMAND to its full path, then restart the server.',
    );
  }
  if (/CERTIFICATE_VERIFY_FAILED|self.signed certificate/i.test(detail)) {
    return new AdoAuthError(
      'The Azure CLI could not verify a TLS certificate.',
      'The server inherited a proxy or CA bundle from its environment. Start it from a shell without HTTP(S)_PROXY / REQUESTS_CA_BUNDLE set.',
    );
  }
  if (
    /az login|AADSTS|interactive authentication|refresh token|expired|no subscription/i.test(detail)
  ) {
    return new AdoAuthError(
      'Your Azure CLI sign-in has expired.',
      'On the host PC run: az login (then pull to refresh here).',
    );
  }
  return new AdoAuthError(
    `Azure CLI failed: ${firstLine}`,
    'Check that `az account show` works on the host PC.',
  );
}
