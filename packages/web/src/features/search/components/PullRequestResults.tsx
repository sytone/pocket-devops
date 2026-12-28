import { PullRequestRow, usePullRequestList } from '@/features/pullrequests';
import { Group } from '@/ui';
import { isSearchable } from '../query';
import { ResultList } from './ResultList';

export function PullRequestResults({ query }: { query: string }) {
  const list = usePullRequestList(
    { q: query.trim(), status: 'all' },
    { enabled: isSearchable(query) },
  );
  return (
    <ResultList
      list={list}
      query={query}
      noun="pull requests"
      render={(items) => (
        <Group>
          {items.map((pr) => (
            <PullRequestRow key={pr.id} pr={pr} />
          ))}
        </Group>
      )}
    />
  );
}
