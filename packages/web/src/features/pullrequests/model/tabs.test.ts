import { describe, expect, it } from 'vitest';
import { asPrTab } from './tabs';

describe('asPrTab', () => {
  it('keeps known tabs and falls back to the overview', () => {
    expect(asPrTab('files')).toBe('files');
    expect(asPrTab('checks')).toBe('checks');
    expect(asPrTab('nope')).toBe('overview');
    expect(asPrTab(undefined)).toBe('overview');
  });
});
