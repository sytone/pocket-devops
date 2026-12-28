import type { AccessToken, TokenProvider } from './token-provider';

/** Uses a personal access token (ADO_PAT) instead of the Azure CLI. */
export class PatTokenProvider implements TokenProvider {
  private readonly token: AccessToken;

  constructor(pat: string) {
    this.token = {
      scheme: 'Basic',
      value: Buffer.from(`:${pat}`).toString('base64'),
      expiresOn: Number.MAX_SAFE_INTEGER,
      user: 'PAT',
    };
  }

  async getToken(): Promise<AccessToken> {
    return this.token;
  }

  invalidate(): void {
    // A PAT cannot be refreshed.
  }
}
