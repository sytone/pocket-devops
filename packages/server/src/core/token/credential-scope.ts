import { createHash } from 'node:crypto';
import type { AccessToken, TokenProvider } from './token-provider';

/**
 * Token provider decorator that also names "whose data is this". Cached Azure DevOps data is keyed by
 * {@link key}, so a different principal, or any credential Azure DevOps has rejected, never sees what
 * was cached for the previous one.
 *
 * - The principal is the token's stable `subject` (tenant and object id from the az CLI token). When a
 *   token does not prove one (a PAT, or a token without those claims) the credential itself is
 *   fingerprinted, which is safe: a different credential never shares a scope. The display name
 *   (`user`) is never used, as two accounts can share one.
 * - Every {@link invalidate} (the HTTP client calls it on a 401) starts a new epoch, discarding the scope
 *   even if the principal name stays the same.
 */
export class CredentialScope implements TokenProvider {
  private epoch = 0;

  constructor(private readonly inner: TokenProvider) {}

  getToken(): Promise<AccessToken> {
    return this.inner.getToken();
  }

  invalidate(): void {
    this.epoch += 1;
    this.inner.invalidate();
  }

  /** Opaque, in-memory only. Never logged or written to disk. */
  async key(): Promise<string> {
    const token = await this.inner.getToken();
    const principal = token.subject
      ? `subject:${token.subject}`
      : `credential:${token.scheme}:${token.value}`;
    return createHash('sha256').update(`${principal}\n${this.epoch}`).digest('hex').slice(0, 24);
  }
}
