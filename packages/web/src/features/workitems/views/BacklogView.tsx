import { useMemo } from 'react';
import { pluralize } from '@/lib/format';
import { useOptionalUrlParam } from '@/lib/url-state';
import { ChipRow, EmptyState, ErrorState, ListSkeleton, QueryView, Section } from '@/ui';
import { useBacklogItems, useBacklogLevels } from '../api';
import { FilterRow } from '../components/FilterRow';
import { ItemGroup } from '../components/ItemGroup';
import { ListNote } from '../components/ListNote';
import { defaultLevel } from '../model/backlog';
import { TeamChip } from './TeamChip';
import { useTeamSelection } from './useTeamSelection';

/** A team's backlog at one level (stories, features, epics...), in backlog order. */
export function BacklogView() {
  const selection = useTeamSelection();
  const levels = useBacklogLevels(selection.teamId);
  const [levelParam, setLevelParam] = useOptionalUrlParam('level');

  const level =
    levels.data?.find((candidate) => candidate.id === levelParam) ??
    defaultLevel(levels.data ?? []);
  const items = useBacklogItems(selection.teamId, level?.id);
  const options = useMemo(
    () => (levels.data ?? []).map((candidate) => ({ value: candidate.id, label: candidate.name })),
    [levels.data],
  );

  if (selection.teams.isError && !selection.teams.data) {
    return (
      <ErrorState error={selection.teams.error} onRetry={() => void selection.teams.refetch()} />
    );
  }

  return (
    <>
      <FilterRow label="Team">
        <TeamChip selection={selection} />
      </FilterRow>
      {options.length > 0 && (
        <ChipRow
          label="Backlog level"
          options={options}
          value={level?.id ?? ''}
          onChange={setLevelParam}
        />
      )}

      {levels.isError && !levels.data ? (
        <ErrorState error={levels.error} onRetry={() => void levels.refetch()} />
      ) : levels.isSuccess && !level ? (
        <EmptyState title="No backlogs" description="This team has no backlog levels turned on." />
      ) : (
        <QueryView
          query={items}
          skeleton={<ListSkeleton rows={6} />}
          isEmpty={(page) => page.items.length === 0}
          empty={
            <EmptyState
              title="Backlog is empty"
              description={`Nothing is on the ${level?.name ?? 'backlog'} level.`}
            />
          }
        >
          {(page) => (
            <Section title={level?.name ?? 'Backlog'} count={page.total ?? page.items.length}>
              <ItemGroup key={`${selection.teamId}-${level?.id}`} items={page.items} />
              {page.total !== undefined && page.total > page.items.length && (
                <ListNote>
                  Showing the first {page.items.length} of {page.total}{' '}
                  {pluralize(page.total, 'item')}.
                </ListNote>
              )}
            </Section>
          )}
        </QueryView>
      )}
    </>
  );
}
