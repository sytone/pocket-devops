import { describe, expect, it } from 'vitest';
import { parseTags } from './field-readers';

describe('parseTags', () => {
  it('splits Azure DevOps semicolon lists and trims', () => {
    expect(parseTags('checkout; cart ;  ;sev1')).toEqual(['checkout', 'cart', 'sev1']);
    expect(parseTags(undefined)).toEqual([]);
    expect(parseTags(5)).toEqual([]);
  });
});
