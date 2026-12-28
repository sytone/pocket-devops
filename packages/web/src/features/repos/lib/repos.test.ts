import { describe, expect, it } from 'vitest';
import type { RepoSummary } from '@pocket/shared';
import { filterRepos, sortRepos } from './repos';

const repo = (name: string, isDisabled = false): RepoSummary => ({
  id: name,
  name,
  isDisabled,
  isFork: false,
  webUrl: `https://dev.azure.com/${name}`,
});

describe('sortRepos', () => {
  it('sorts by name and moves disabled repositories to the end', () => {
    const sorted = sortRepos([repo('zeta'), repo('Alpha', true), repo('beta'), repo('alpha2')]);
    expect(sorted.map((r) => r.name)).toEqual(['alpha2', 'beta', 'zeta', 'Alpha']);
  });

  it('does not mutate its input', () => {
    const input = [repo('b'), repo('a')];
    sortRepos(input);
    expect(input.map((r) => r.name)).toEqual(['b', 'a']);
  });
});

describe('filterRepos', () => {
  it('matches names ignoring case and surrounding spaces', () => {
    const repos = [repo('storefront'), repo('Docs')];
    expect(filterRepos(repos, ' STORE ').map((r) => r.name)).toEqual(['storefront']);
    expect(filterRepos(repos, '')).toHaveLength(2);
    expect(filterRepos(repos, 'nope')).toHaveLength(0);
  });
});
