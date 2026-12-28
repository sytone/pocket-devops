import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import type { QueryTreeNode } from '@pocket/shared';
import { EmptyState, Group, ListSkeleton, QueryView, SearchField, Section } from '@/ui';
import { useQueryNodes } from '../api';
import { ListNote } from '../components/ListNote';
import { filterQueryNodes } from '../model/queries';
import { QueryNodes } from './QueryNodes';
import { QueryResults } from './QueryResults';

interface OpenedFromTree {
  fromQueries?: boolean;
  name?: string;
}

/** Saved queries as folders; tapping a query runs it and shows its rows (the id lives in `?query=`). */
export function QueriesView() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const opened = location.state as OpenedFromTree | null;
  const queryId = params.get('query');

  const open = (node: QueryTreeNode) => {
    const next = new URLSearchParams(params);
    next.set('query', node.id);
    navigate(
      { search: next.toString() },
      { state: { fromQueries: true, name: node.name } satisfies OpenedFromTree },
    );
  };

  const back = () => {
    if (opened?.fromQueries) {
      navigate(-1);
      return;
    }
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('query');
        return next;
      },
      { replace: true },
    );
  };

  if (queryId)
    return (
      <QueryResults key={queryId} queryId={queryId} fallbackName={opened?.name} onBack={back} />
    );
  return <QueryFolders onOpen={open} />;
}

function QueryFolders({ onOpen }: { onOpen: (node: QueryTreeNode) => void }) {
  const roots = useQueryNodes('');
  const [filter, setFilter] = useState('');

  return (
    <>
      <SearchField
        value={filter}
        onChange={setFilter}
        placeholder="Filter queries by name"
        label="Filter queries"
      />
      <QueryView
        query={roots}
        skeleton={<ListSkeleton rows={6} />}
        isEmpty={(nodes) => nodes.length === 0}
        empty={
          <EmptyState
            title="No saved queries"
            description="Queries you create in Azure DevOps show up here."
          />
        }
      >
        {(nodes) => (
          <>
            {filter.trim() &&
              nodes.every((root) => filterQueryNodes(root.children ?? [], filter).length === 0) && (
                <ListNote>
                  No query names match “{filter.trim()}”. Open a folder to look inside it.
                </ListNote>
              )}
            {nodes.map((root) => (
              <Section key={root.id} title={root.name} count={root.children?.length}>
                {root.children && root.children.length > 0 ? (
                  <Group>
                    <QueryNodes nodes={root.children} filter={filter} onOpen={onOpen} />
                  </Group>
                ) : (
                  <EmptyState title="Empty" description="There are no queries in this folder." />
                )}
              </Section>
            ))}
          </>
        )}
      </QueryView>
    </>
  );
}
