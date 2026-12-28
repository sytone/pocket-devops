import { WorkItemRow } from '@/features/workitems';
import { Group } from '@/ui';
import { useWorkItemSearch } from '../api';
import { Highlight } from './Highlight';
import { ResultList, ResultNotice } from './ResultList';
import styles from './WorkItemResults.module.css';

export function WorkItemResults({ query }: { query: string }) {
  const list = useWorkItemSearch(query, true);
  return (
    <ResultList
      list={list}
      query={query}
      noun="work items"
      notice={
        list.firstPage?.usedFallback ? (
          <ResultNotice>The search index is unavailable, so only titles were matched.</ResultNotice>
        ) : undefined
      }
      render={(hits) => (
        <Group>
          {hits.map(({ item, highlight }) => (
            <div key={item.id}>
              <WorkItemRow item={item} />
              {highlight && (
                <p className={styles.excerpt}>
                  <Highlight text={highlight.text} ranges={highlight.ranges} />
                </p>
              )}
            </div>
          ))}
        </Group>
      )}
    />
  );
}
