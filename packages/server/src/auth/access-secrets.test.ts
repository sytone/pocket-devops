import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatCode, loadAccessSecrets, normalizeCode } from './access-secrets';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pocket-secrets-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('code formatting', () => {
  it('normalises what a person types', () => {
    expect(normalizeCode(' abcd-efgh 2345 ')).toBe('ABCDEFGH2345');
  });

  it('formats in groups of four', () => {
    expect(formatCode('ABCDEFGH2345')).toBe('ABCD-EFGH-2345');
  });
});

describe('loadAccessSecrets', () => {
  it('generates a readable 12 character code and persists it', () => {
    const first = loadAccessSecrets(dir);
    expect(first.accessCode).toMatch(/^[A-HJKMNP-Z2-9]{12}$/);
    expect(readFileSync(join(dir, 'access-code'), 'utf8').trim()).toBe(first.accessCode);

    const second = loadAccessSecrets(dir);
    expect(second.accessCode).toBe(first.accessCode);
    expect(second.sessionKey.equals(first.sessionKey)).toBe(true);
  });

  it('lets an override win and changes the signing key so old sessions stop working', () => {
    const generated = loadAccessSecrets(dir);
    const overridden = loadAccessSecrets(dir, 'my-own-code-1');
    expect(overridden.accessCode).toBe('MYOWNCODE1');
    expect(overridden.sessionKey.equals(generated.sessionKey)).toBe(false);
  });

  it('ignores an empty stored code file', () => {
    writeFileSync(join(dir, 'access-code'), '\n');
    expect(loadAccessSecrets(dir).accessCode).toHaveLength(12);
  });
});
