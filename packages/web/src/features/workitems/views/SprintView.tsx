import { useMemo } from 'react';
import { useCurrentUser } from '@/api/meta';
import { useOptionalUrlParam, useUrlParam } from '@/lib/url-state';
import { EmptyState, ErrorState, FilterChip, ListSkeleton, QueryView, Section } from '@/ui';
import { useIterationItems, useTeamIterations } from '../api';
import { ChoiceChip } from '../components/ChoiceChip';
import { FilterRow } from '../components/FilterRow';
import { ItemGroup } from '../components/ItemGroup';
import { ListNote } from '../components/ListNote';
import { useTypeCatalog } from '../useTypeCatalog';
import {
  defaultIteration,
  iterationRange,
  sortIterations,
  timeFrameLabel,
} from '../model/iterations';
import { filterSprintItems, groupByState, summarizeSprint } from '../model/sprint';
import { ProgressCard } from '../components/ProgressCard';
import { StateHeading } from './StateHeading';
import { TeamChip } from './TeamChip';
import { useTeamSelection } from './useTeamSelection';

/** The team's sprint: items grouped by state in board order, with a progress summary. */
export function SprintView() {
  const selection = useTeamSelection();
  const { teamId } = selection;
  const iterations = useTeamIterations(teamId);
  const [iterationParam, setIterationParam] = useOptionalUrlParam('iteration');
  const [who, setWho] = useUrlParam<'' | 'me'>('who', '');
  const [type, setType] = useOptionalUrlParam('type');
  const me = useCurrentUser();
  const catalog = useTypeCatalog();

  const sorted = useMemo(() => sortIterations(iterations.data ?? []), [iterations.data]);
  const iteration =
    sorted.find((candidate) => candidate.id === iterationParam) ?? defaultIteration(sorted);
  const items = useIterationItems(teamId, iteration?.id);

  const iterationOptions = useMemo(
    () =>
      sorted.map((candidate) => ({
        value: candidate.id,
        label: candidate.name,
        description: [timeFrameLabel(candidate), iterationRange(candidate)]
          .filter(Boolean)
          .join(' · '),
      })),
    [sorted],
  );

  const typeOptions = useMemo(() => {
    const names = [...new Set((items.data?.items ?? []).map((item) => item.type))].sort();
    return names.map((name) => ({ value: name, label: name }));
  }, [items.data]);

  const visible = useMemo(
    () =>
      filterSprintItems(items.data?.items ?? [], {
        type,
        assignee: who === 'me' ? me.data?.uniqueName : undefined,
      }),
    [items.data, type, who, me.data],
  );
  const groups = useMemo(() => groupByState(visible, catalog), [visible, catalog]);
  const summary = useMemo(() => summarizeSprint(visible, catalog), [visible, catalog]);

  if (selection.teams.isError && !selection.teams.data) {
    return (
      <ErrorState error={selection.teams.error} onRetry={() => void selection.teams.refetch()} />
    );
  }

  return (
    <>
      <FilterRow label="Sprint">
        <TeamChip selection={selection} />
        <ChoiceChip
          title="Sprint"
          options={iterationOptions}
          value={iteration?.id}
          onChange={setIterationParam}
          loading={iterations.isPending}
          searchable
          active
          emptyText="This team has no sprints."
        />
      </FilterRow>
      <FilterRow label="Filters">
        <FilterChip
          label="Assigned to me"
          active={who === 'me'}
          onClick={() => setWho(who === 'me' ? '' : 'me')}
        />
        <ChoiceChip
          title="Type"
          options={typeOptions}
          value={type}
          onChange={setType}
          clearLabel="All types"
          onClear={() => setType(undefined)}
        />
      </FilterRow>

      {iterations.isError && !iterations.data ? (
        <ErrorState error={iterations.error} onRetry={() => void iterations.refetch()} />
      ) : iterations.isSuccess && !iteration ? (
        <EmptyState title="No sprints" description="This team has not set up any sprints yet." />
      ) : (
        <QueryView
          query={items}
          skeleton={<ListSkeleton rows={6} />}
          isEmpty={() => visible.length === 0}
          empty={
            <EmptyState
              title="Nothing in this sprint"
              description={
                who === 'me' || type
                  ? 'No items match these filters.'
                  : 'No work items are planned for it yet.'
              }
            />
          }
        >
          {(page) => (
            <>
              <ProgressCard summary={summary} />
              {(page.hasMore || (page.total ?? 0) > page.items.length) && (
                <ListNote>
                  Showing the first {page.items.length}
                  {page.total !== undefined && page.total > page.items.length
                    ? ` of ${page.total}`
                    : ''}{' '}
                  items, so progress may be understated.
                </ListNote>
              )}
              {groups.map((group) => (
                <Section
                  key={`${iteration?.id}-${group.state}`}
                  title={<StateHeading tone={group.tone} state={group.state} />}
                  count={group.items.length}
                >
                  <ItemGroup items={group.items} />
                </Section>
              ))}
            </>
          )}
        </QueryView>
      )}
    </>
  );
}
