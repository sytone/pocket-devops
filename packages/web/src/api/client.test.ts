import { afterEach, describe, expect, it } from 'vitest';
import { setActiveProject, withProjectScope } from './client';

afterEach(() => setActiveProject(undefined));

describe('withProjectScope', () => {
  it('leaves the URL alone until a project is open', () => {
    expect(withProjectScope('/api/repos/r/raw?path=%2Fa.png')).toBe(
      '/api/repos/r/raw?path=%2Fa.png',
    );
  });

  it('adds the open project, encoded, to URLs with and without a query', () => {
    setActiveProject('Fabrikam Web');
    expect(withProjectScope('/api/runs/1/artifacts/a/download')).toBe(
      '/api/runs/1/artifacts/a/download?project=Fabrikam%20Web',
    );
    expect(withProjectScope('/api/repos/r/raw?path=%2Fa.png')).toBe(
      '/api/repos/r/raw?path=%2Fa.png&project=Fabrikam%20Web',
    );
  });
});
