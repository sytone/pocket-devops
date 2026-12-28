import { afterEach, describe, expect, it } from 'vitest';
import { readStored, storageKey, writeStored } from './storage';

describe('storage', () => {
  afterEach(() => localStorage.clear());

  it('keeps global keys stable and scopes others by organization and project', () => {
    expect(storageKey('theme')).toBe('pocket.theme');
    expect(storageKey('project', { organization: 'contoso' })).toBe('pocket.project@contoso');
    expect(storageKey('recentSearches', { organization: 'contoso', project: 'Fabrikam/Web' })).toBe(
      'pocket.recentSearches@contoso/Fabrikam%2FWeb',
    );
  });

  it('forgets a key written as undefined', () => {
    writeStored('pocket.x', 'a');
    expect(readStored('pocket.x')).toBe('a');
    writeStored('pocket.x', undefined);
    expect(readStored('pocket.x')).toBeUndefined();
  });
});
