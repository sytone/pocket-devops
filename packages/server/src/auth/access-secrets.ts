import { randomBytes, randomInt } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// No 0/O, 1/I/L: the code is read off a screen and typed on a phone.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12;

export const normalizeCode = (value: string): string => value.replace(/[\s-]/g, '').toUpperCase();

export const formatCode = (code: string): string => code.replace(/(.{4})(?=.)/g, '$1-');

function generateCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

function readOrCreate(file: string, create: () => string): string {
  if (existsSync(file)) {
    const existing = readFileSync(file, 'utf8').trim();
    if (existing) return existing;
  }
  const value = create();
  writeFileSync(file, `${value}\n`, { mode: 0o600 });
  try {
    chmodSync(file, 0o600);
  } catch {
    // Not supported on every filesystem (e.g. Windows ACLs); the directory is already user-local.
  }
  return value;
}

/** The access code a browser must present once, and the key that signs its session cookie. */
export interface AccessSecrets {
  /** Normalised (upper-case, no separators). */
  accessCode: string;
  /** Signing key. Changes whenever the access code changes, which revokes old sessions. */
  sessionKey: Buffer;
}

export function loadAccessSecrets(dataDir: string, override?: string): AccessSecrets {
  mkdirSync(dataDir, { recursive: true });
  const stored = readOrCreate(join(dataDir, 'access-code'), generateCode);
  const accessCode = normalizeCode(override ?? stored);
  const keyMaterial = readOrCreate(join(dataDir, 'session-key'), () =>
    randomBytes(32).toString('hex'),
  );
  return { accessCode, sessionKey: Buffer.from(`${keyMaterial}:${accessCode}`, 'utf8') };
}
