import { Search } from 'lucide-react';
import { useEffect } from 'react';
import { useUrlParam } from '@/lib/url-state';
import { EmptyState, Screen, SearchField, Segmented, type TabOption } from '@/ui';
import { CodeResults } from '../components/CodeResults';
import { JumpToNumber } from '../components/JumpToNumber';
import { PullRequestResults } from '../components/PullRequestResults';
import { RecentSearches } from '../components/RecentSearches';
import { WorkItemResults } from '../components/WorkItemResults';
import { SEARCH_SCOPES, isSearchable, parseItemNumber, type SearchScope } from '../query';
import { useRecentSearches } from '../use-recent-searches';

const SCOPE_OPTIONS: readonly TabOption<SearchScope>[] = [
  { value: 'workitems', label: 'Work items' },
  { value: 'code', label: 'Code' },
  { value: 'prs', label: 'Pull requests' },
];

const PLACEHOLDERS: Record<SearchScope, string> = {
  workitems: 'Search work items or enter a number',
  code: 'Search code across repositories',
  prs: 'Search pull requests',
};

const isScope = (value: string): value is SearchScope =>
  (SEARCH_SCOPES as readonly string[]).includes(value);

export default function SearchPage() {
  const [q, setQ] = useUrlParam<string>('q', '');
  const [rawScope, setScope] = useUrlParam<string>('scope', 'workitems');
  const scope: SearchScope = isScope(rawScope) ? rawScope : 'workitems';
  const { recent, remember, clear } = useRecentSearches();

  const query = q.trim();
  const searchable = isSearchable(query);
  const itemNumber = parseItemNumber(query);

  // Remember a query once the user has settled on it (it matched something), not every keystroke.
  useEffect(() => {
    if (!searchable) return undefined;
    const timer = setTimeout(() => remember(query), 1500);
    return () => clearTimeout(timer);
  }, [query, searchable, remember]);

  return (
    <Screen
      title="Search"
      large
      toolbar={
        <>
          <SearchField
            value={q}
            onChange={setQ}
            placeholder={PLACEHOLDERS[scope]}
            autoFocus={!q}
            label="Search"
          />
          <Segmented label="Search in" options={SCOPE_OPTIONS} value={scope} onChange={setScope} />
        </>
      }
    >
      {itemNumber !== undefined && <JumpToNumber id={itemNumber} />}
      {!searchable && itemNumber === undefined && (
        <>
          <RecentSearches recent={recent} onPick={setQ} onClear={clear} />
          {recent.length === 0 && (
            <EmptyState
              icon={<Search size={26} />}
              title="Search Azure DevOps"
              description="Find work items, code and pull requests. Type a number to jump straight to it."
            />
          )}
        </>
      )}
      {searchable && scope === 'workitems' && <WorkItemResults query={query} />}
      {searchable && scope === 'code' && <CodeResults query={query} />}
      {searchable && scope === 'prs' && <PullRequestResults query={query} />}
    </Screen>
  );
}
