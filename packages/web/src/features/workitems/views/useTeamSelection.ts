import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { useTeams } from '@/api/meta';
import { useProject } from '@/app/ProjectProvider';
import { useDefaultTeamId } from '../api';
import { readRememberedTeam, rememberTeam, resolveTeamId } from '../model/teamStorage';

/** Params that only make sense within one team, dropped when the team changes. */
const TEAM_SCOPED = ['iteration', 'level'];

/** The team a Sprint or Backlog view is about: URL, else the last one used, else the project's default. */
export function useTeamSelection() {
  const teams = useTeams();
  const defaultTeam = useDefaultTeamId();
  const [params, setParams] = useSearchParams();
  const { organization, project } = useProject();
  const scope = useMemo(() => ({ organization, project }), [organization, project]);

  const teamId = resolveTeamId(teams.data ?? [], {
    fromUrl: params.get('team') ?? undefined,
    remembered: readRememberedTeam(scope),
    defaultId: defaultTeam.data ?? undefined,
  });
  const team = teams.data?.find((candidate) => candidate.id === teamId);

  const select = useCallback(
    (id: string) => {
      rememberTeam(scope, id);
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set('team', id);
          TEAM_SCOPED.forEach((key) => next.delete(key));
          return next;
        },
        { replace: true },
      );
    },
    [scope, setParams],
  );

  return { teams, teamId, team, select, pending: teams.isPending || defaultTeam.isPending };
}

export type TeamSelection = ReturnType<typeof useTeamSelection>;
