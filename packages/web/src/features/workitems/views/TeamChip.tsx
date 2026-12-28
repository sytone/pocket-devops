import { useMemo } from 'react';
import { ChoiceChip } from '../components/ChoiceChip';
import type { TeamSelection } from './useTeamSelection';

/** Chip showing the current team; opens a searchable list of all teams. */
export function TeamChip({ selection }: { selection: TeamSelection }) {
  const options = useMemo(
    () => (selection.teams.data ?? []).map((team) => ({ value: team.id, label: team.name })),
    [selection.teams.data],
  );
  return (
    <ChoiceChip
      title="Team"
      options={options}
      value={selection.teamId}
      onChange={selection.select}
      searchable
      loading={selection.teams.isPending}
      active
    />
  );
}
