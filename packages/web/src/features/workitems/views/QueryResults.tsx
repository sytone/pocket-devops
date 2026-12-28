import { ArrowLeft } from 'lucide-react';
import { formatCount, pluralize } from '@/lib/format';
import { Button, EmptyState, Group, ListSkeleton, LoadMore, QueryView, Section } from '@/ui';
import { useQueryRun } from '../api';
import { ListNote } from '../components/ListNote';
import { WorkItemRow } from '../components/WorkItemRow';
import { queryKindLabel } from '../model/queries';

interface Props {
  queryId: string;
  /** Name from the tree, used until the run reports its own. */
  fallbackName?: string;
  onBack: () => void;
}

/** The rows a saved query returns. Tree and direct-link queries arrive flattened, indented by depth. */
export function QueryResults({ queryId, fallbackName, onBack }: Props) {
  const run = useQueryRun(queryId);
  const name = run.firstPage?.queryName ?? fallbackName ?? 'Query results';
  const kind = queryKindLabel(run.firstPage?.queryType);

  return (
    <>
      <div>
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={16} />} onClick={onBack}>
          All queries
        </Button>
      </div>
      <Section title={name} count={run.total}>
        {kind && run.firstPage?.queryType !== 'flat' && (
          <ListNote>{kind} query: rows are indented under their parents.</ListNote>
        )}
        <QueryView
          query={run}
          skeleton={<ListSkeleton rows={6} />}
          isEmpty={() => run.items.length === 0}
          empty={
            <EmptyState
              title="No results"
              description="This query does not return any work items right now."
            />
          }
        >
          {() => (
            <>
              <Group>
                {run.items.map((item, index) => (
                  <WorkItemRow key={`${item.id}-${index}`} item={item} />
                ))}
              </Group>
              <LoadMore
                hasMore={Boolean(run.hasNextPage)}
                error={run.isFetchNextPageError}
                loading={run.isFetchingNextPage}
                onLoad={() => void run.fetchNextPage()}
                label={
                  run.total !== undefined
                    ? `Show more (${formatCount(run.items.length)} of ${formatCount(run.total)} ${pluralize(run.total, 'item')})`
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
