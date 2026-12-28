/**
 * Small, failure-tolerant wrapper over localStorage. Private mode, a full quota or a blocked storage
 * API must never break a screen: remembering a choice is a nicety, not a requirement.
 */

const PREFIX = 'pocket.';

/** Where a remembered value applies. Organization- and project-specific choices must not leak across. */
export interface StorageScope {
  organization: string;
  project?: string;
}

/** `pocket.{name}` or `pocket.{name}@{organization}[/{project}]`, with each scope part encoded. */
export function storageKey(name: string, scope?: StorageScope): string {
  if (!scope) return PREFIX + name;
  const parts = [scope.organization, scope.project].filter((part) => part !== undefined);
  return `${PREFIX}${name}@${parts.map((part) => encodeURIComponent(part)).join('/')}`;
}

function storage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function readStored(key: string): string | undefined {
  try {
    return storage()?.getItem(key) || undefined;
  } catch {
    return undefined;
  }
}

/** Stores `value`, or forgets the key when `value` is undefined. */
export function writeStored(key: string, value: string | undefined): void {
  try {
    if (value === undefined) storage()?.removeItem(key);
    else storage()?.setItem(key, value);
  } catch {
    // Not persisted; the choice lasts until the page is closed.
  }
}

export function readStoredJson(key: string): unknown {
  const raw = readStored(key);
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

export function writeStoredJson(key: string, value: unknown): void {
  writeStored(key, JSON.stringify(value));
}
