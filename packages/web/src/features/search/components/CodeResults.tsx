import { useCodeSearch } from '../api';
import { CodeHitCard } from './CodeHitCard';
import { ResultList } from './ResultList';
import styles from './ResultList.module.css';

export function CodeResults({ query }: { query: string }) {
  const list = useCodeSearch(query, true);
  return (
    <ResultList
      list={list}
      query={query}
      noun="files"
      render={(hits) => (
        <div className={styles.results}>
          {hits.map((hit) => (
            <CodeHitCard key={`${hit.repo.id}:${hit.path}:${hit.branch ?? ''}`} hit={hit} />
          ))}
        </div>
      )}
    />
  );
}
