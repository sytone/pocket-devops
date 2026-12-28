import { describe, expect, it } from 'vitest';
import { toFieldPath } from './metadata';

describe('toFieldPath', () => {
  it('removes the structure node segment from classification paths', () => {
    expect(toFieldPath('\\FabrikamWeb\\Iteration\\Sprint 1')).toBe('FabrikamWeb\\Sprint 1');
    expect(toFieldPath('\\FabrikamWeb\\Area')).toBe('FabrikamWeb');
    expect(toFieldPath('\\FabrikamWeb')).toBe('FabrikamWeb');
  });
});
