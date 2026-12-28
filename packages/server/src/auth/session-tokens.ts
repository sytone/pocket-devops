import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'pocket_session';
export const SESSION_TTL_MS = 180 * 24 * 60 * 60 * 1000;

const sign = (key: Buffer, payload: string): Buffer =>
  createHmac('sha256', key).update(payload).digest();

export function safeEqual(a: string | Buffer, b: string | Buffer): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Stateless signed session tokens: `<expiryEpochSeconds>.<hmac>`. */
export class SessionTokens {
  constructor(
    private readonly key: Buffer,
    private readonly ttlMs = SESSION_TTL_MS,
    private readonly now: () => number = Date.now,
  ) {}

  issue(): string {
    const expires = Math.floor((this.now() + this.ttlMs) / 1000);
    const payload = `v1.${expires}`;
    return `${expires}.${sign(this.key, payload).toString('base64url')}`;
  }

  verify(token: string | undefined): boolean {
    if (!token) return false;
    const [expiresText, signature] = token.split('.');
    const expires = Number(expiresText);
    if (!signature || !Number.isInteger(expires) || expires * 1000 <= this.now()) return false;
    const expected = sign(this.key, `v1.${expires}`).toString('base64url');
    return safeEqual(signature, expected);
  }

  get maxAgeSeconds(): number {
    return Math.floor(this.ttlMs / 1000);
  }
}
