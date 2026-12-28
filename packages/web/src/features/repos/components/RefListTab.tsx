import { useMemo, useState, type ReactNode } from 'react';
import type { RefInfo } from '@pocket/shared';
import { EmptyState, ErrorState, Group, ListSkeleton, SearchField } from '@/ui';
import { useRefs, type RefListKind } from '../api';
import { isRefListCapped, orderRefs } from '../lib/refs';
import styles from './RefListTab.module.css';

interface RefListTabProps {
  repo: string;
  kind: RefListKind;
  noun: { singular: string; plural: string };
  renderRow: (ref: RefInfo) => ReactNode;
  /** Shown instead of the generic hint when the list is cut off. */
  capNote?: string;
}

/** Searchable list of branches or tags. Searching happens on the server because the lists can be huge. */
export function RefListTab({ repo, kind, noun, renderRow, capNote }: RefListTabProps) {
  const [query, setQuery] = useState('');
  const text = query.trim();
  const refs = useRefs({ repo, kind, q: text });
  const ordered = useMemo(() => orderRefs(refs.data ?? []), [refs.data]);

  return (
    <div className={styles.root}>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={`Search ${noun.plural}`}
        label={`Search ${noun.plural}`}
        debounceMs={300}
      />
      {refs.isPending ? (
        <ListSkeleton rows={7} />
      ) : refs.isError && refs.data === undefined ? (
        <ErrorState error={refs.error} onRetry={() => void refs.refetch()} />
      ) : ordered.length === 0 ? (
        <EmptyState
          title={text ? 'No matches' : `No ${noun.plural}`}
          description={text ? `No ${noun.singular} name contains “${text}”.` : undefined}
        />
      ) : (
        <>
          <Group>{ordered.map(renderRow)}</Group>
          {isRefListCapped(ordered.length) && (
            <p className={styles.note}>
              {capNote ?? `Showing the first 100 ${noun.plural}. Search to find a specific one.`}
            </p>
          )}
        </>
      )}
    </div>
  );
}
