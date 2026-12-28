import type { RepoSummary } from '@pocket/shared';

const byName = (a: RepoSummary, b: RepoSummary): number =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });

/** Usable repositories first (alphabetical), disabled ones last. */
export const sortRepos = (repos: readonly RepoSummary[]): RepoSummary[] =>
  [...repos].sort((a, b) => Number(a.isDisabled) - Number(b.isDisabled) || byName(a, b));

export function filterRepos(repos: readonly RepoSummary[], query: string): RepoSummary[] {
  const needle = query.trim().toLowerCase();
  return needle ? repos.filter((repo) => repo.name.toLowerCase().includes(needle)) : [...repos];
}
