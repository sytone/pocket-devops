import { useMemo, useState } from 'react';
import { FolderGit2 } from 'lucide-react';
import type { RepoSummary } from '@pocket/shared';
import { EmptyState, Group, ListSkeleton, QueryView, SearchField } from '@/ui';
import { pluralize } from '@/lib/format';
import { useRepos } from '../api';
import { filterRepos, sortRepos } from '../lib/repos';
import { RepoRow } from './RepoRow';
import styles from './RepoList.module.css';

/**
 * Searchable list of the project's repositories. It has no title bar of its own: the Code tab
 * of the pull requests feature provides the surrounding screen.
 */
export function RepoList() {
  const query = useRepos();
  const [search, setSearch] = useState('');

  return (
    <div className={styles.list}>
      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search repositories"
        debounceMs={0}
        label="Search repositories"
      />
      <QueryView
        query={query}
        skeleton={<ListSkeleton rows={7} />}
        isEmpty={(repos) => repos.length === 0}
        empty={
          <EmptyState
            title="No repositories"
            description="This project does not have any Git repositories yet."
            icon={<FolderGit2 size={26} />}
          />
        }
      >
        {(repos) => <Repositories repos={repos} search={search} onClear={() => setSearch('')} />}
      </QueryView>
    </div>
  );
}

interface RepositoriesProps {
  repos: RepoSummary[];
  search: string;
  onClear: () => void;
}

function Repositories({ repos, search, onClear }: RepositoriesProps) {
  const sorted = useMemo(() => sortRepos(repos), [repos]);
  const visible = useMemo(() => filterRepos(sorted, search), [sorted, search]);

  if (visible.length === 0) {
    return (
      <EmptyState
        title="No matching repositories"
        description={`Nothing is named like “${search.trim()}”.`}
        action={
          <button type="button" className={styles.clear} onClick={onClear}>
            Show all repositories
          </button>
        }
      />
    );
  }

  return (
    <>
      <p className={styles.count} aria-live="polite">
        {search.trim() ? `${visible.length} of ` : ''}
        {pluralize(repos.length, 'repository', 'repositories')}
      </p>
      <Group>
        {visible.map((repo) => (
          <RepoRow key={repo.id} repo={repo} />
        ))}
      </Group>
    </>
  );
}
