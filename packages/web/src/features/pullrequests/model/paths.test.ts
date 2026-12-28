import { describe, expect, it } from 'vitest';
import { displayPath, normalizePath, samePath, shortBranch } from './paths';

describe('paths', () => {
  it('compares Azure DevOps paths without caring about the leading slash or case', () => {
    expect(normalizePath('src/A.ts')).toBe('/src/a.ts');
    expect(samePath('/src/A.ts', 'src/a.ts')).toBe(true);
    expect(samePath('/a.ts', undefined)).toBe(false);
  });

  it('formats paths and branches for display', () => {
    expect(displayPath('/src/app.ts')).toBe('src/app.ts');
    expect(shortBranch('refs/heads/users/avery/x')).toBe('users/avery/x');
    expect(shortBranch('main')).toBe('main');
  });
});
