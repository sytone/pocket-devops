import type { AccessToken, TokenProvider } from './token-provider';

/**
 * Decorator that caches tokens until shortly before they expire and collapses concurrent
 * refreshes into one call to the wrapped provider.
 */
export class CachingTokenProvider implements TokenProvider {
  private cached?: AccessToken;
  private inflight?: Promise<AccessToken>;

  constructor(
    private readonly inner: TokenProvider,
    private readonly refreshMarginMs = 5 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async getToken(): Promise<AccessToken> {
    if (this.cached && this.cached.expiresOn - this.refreshMarginMs > this.now())
      return this.cached;
    if (!this.inflight) {
      this.inflight = this.inner
        .getToken()
        .then((token) => (this.cached = token))
        .finally(() => (this.inflight = undefined));
    }
    return this.inflight;
  }

  invalidate(): void {
    this.cached = undefined;
    this.inner.invalidate();
  }
}
