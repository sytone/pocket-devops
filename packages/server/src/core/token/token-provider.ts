export interface AccessToken {
  scheme: 'Bearer' | 'Basic';
  /** Bearer token, or base64("":pat) for Basic. */
  value: string;
  /** Epoch milliseconds. */
  expiresOn: number;
  /** Signed-in principal for display, when known. Not an identifier: it may be just a name. */
  user?: string;
  /** Stable principal id (`tenant:object-id`) when the token proves one. Used to scope cached data. */
  subject?: string;
}

/** Source of Azure DevOps credentials. Implementations are interchangeable (LSP). */
export interface TokenProvider {
  getToken(): Promise<AccessToken>;
  /** Drops any cached credential so the next call fetches a fresh one. */
  invalidate(): void;
}

export const authorizationHeader = (token: AccessToken): string => `${token.scheme} ${token.value}`;
