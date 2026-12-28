import { useMemo } from 'react';
import { WORK_ITEM_SCOPES, type WorkItemScope } from '@pocket/shared';
import { formatCount, pluralize } from '@/lib/format';
import {
  ChipRow,
  EmptyState,
  FilterChip,
  Group,
  ListSkeleton,
  LoadMore,
  QueryView,
  SearchField,
  Section,
} from '@/ui';
import { useWorkItemList } from '../api';
import { ChoiceChip } from '../components/ChoiceChip';
import { FilterRow } from '../components/FilterRow';
import { useTypeOptions } from '../components/useTypeOptions';
import { WorkItemRow } from '../components/WorkItemRow';
import {
  SCOPE_LABELS,
  SORT_LABELS,
  STATE_FILTER_LABELS,
  buildMineQuery,
  countActiveFilters,
  isIdQuery,
  type SortKey,
  type StateFilter,
} from '../model/listFilters';
import { useMineFilters } from './useMineFilters';

const SCOPE_OPTIONS = WORK_ITEM_SCOPES.map((value) => ({ value, label: SCOPE_LABELS[value] }));
const STATE_OPTIONS = (Object.keys(STATE_FILTER_LABELS) as StateFilter[]).map((value) => ({
  value,
  label: STATE_FILTER_LABELS[value],
}));
const SORT_OPTIONS = (Object.keys(SORT_LABELS) as SortKey[]).map((value) => ({
  value,
  label: SORT_LABELS[value],
}));

const EMPTY_TEXT: Record<WorkItemScope, string> = {
  assignedToMe: 'Nothing is assigned to you with these filters.',
  createdByMe: 'You have not created any work items that match.',
  following: 'You are not following any matching work items.',
  mentioned: 'Nobody has mentioned you in a matching work item.',
  recent: 'No recent activity matches these filters.',
  all: 'No work items match these filters.',
};

/** Work items by scope with state, type and sort filters and free-text / id search. */
export function MineView() {
  const { filters, set, reset } = useMineFilters();
  const types = useTypeOptions();
  const query = useMemo(() => buildMineQuery(filters), [filters]);
  const list = useWorkItemList(query);
  const idLookup = isIdQuery(filters.q);
  const active = countActiveFilters(filters);

  return (
    <>
      <ChipRow
        label="Show"
        options={SCOPE_OPTIONS}
        value={filters.scope}
        onChange={(scope) => set({ scope })}
      />
      <SearchField
        value={filters.q}
        onChange={(q) => set({ q })}
        placeholder="Search titles or enter an ID"
        label="Search work items"
      />
      <FilterRow label="Filters">
        <ChoiceChip
          title="State"
          options={STATE_OPTIONS}
          value={filters.state}
          onChange={(state) => set({ state })}
        />
        <ChoiceChip
          title="Type"
          options={types.options}
          value={filters.type}
          onChange={(type) => set({ type })}
          clearLabel="All types"
          onClear={() => set({ type: undefined })}
          loading={types.loading}
          searchable
        />
        <ChoiceChip
          title="Sort"
          options={SORT_OPTIONS}
          value={filters.sort}
          onChange={(sort) => set({ sort })}
        />
        {active > 0 && <FilterChip label="Reset filters" active={false} onClick={reset} />}
      </FilterRow>

      <Section title={idLookup ? 'Matching ID' : SCOPE_LABELS[filters.scope]} count={list.total}>
        <QueryView
          query={list}
          skeleton={<ListSkeleton rows={6} />}
          isEmpty={() => list.items.length === 0}
          empty={
            <EmptyState
              title="No work items"
              description={idLookup ? 'No work item has that ID.' : EMPTY_TEXT[filters.scope]}
            />
          }
        >
          {() => (
            <>
              <Group>
                {list.items.map((item) => (
                  <WorkItemRow
                    key={item.id}
                    item={item}
                    showAssignee={filters.scope !== 'assignedToMe' || idLookup}
                  />
                ))}
              </Group>
              <LoadMore
                hasMore={Boolean(list.hasNextPage)}
                error={list.isFetchNextPageError}
                loading={list.isFetchingNextPage}
                onLoad={() => void list.fetchNextPage()}
                label={
                  list.total !== undefined
                    ? `Show more (${formatCount(list.items.length)} of ${formatCount(list.total)} ${pluralize(list.total, 'item')})`
                    : 'Show more'
                }
              />
            </>
          )}
        </QueryView>
      </Section>
    </>
  );
}
