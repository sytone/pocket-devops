import { readStored, storageKey, writeStored, type StorageScope } from '@/lib/storage';

/** Team ids belong to one project, so the remembered team is kept per organization and project. */
const teamKey = (scope: StorageScope): string => storageKey('workitems.team', scope);

/** The team picked last time on the Sprint/Backlog views of this project. */
export function readRememberedTeam(scope: StorageScope): string | undefined {
  return readStored(teamKey(scope));
}

export function rememberTeam(scope: StorageScope, teamId: string): void {
  writeStored(teamKey(scope), teamId);
}

/**
 * Picks the team to show: the one in the URL, else the remembered one, else the project's default,
 * else the first team. Only ids that exist are accepted, so a stale choice cannot break the screen.
 */
export function resolveTeamId(
  teams: readonly { id: string }[],
  options: { fromUrl?: string; remembered?: string; defaultId?: string },
): string | undefined {
  const exists = (id: string | undefined): id is string =>
    Boolean(id) && teams.some((team) => team.id === id);
  if (exists(options.fromUrl)) return options.fromUrl;
  if (exists(options.remembered)) return options.remembered;
  if (exists(options.defaultId)) return options.defaultId;
  return teams[0]?.id;
}
