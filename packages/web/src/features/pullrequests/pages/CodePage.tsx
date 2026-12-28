import { useQueryClient } from '@tanstack/react-query';
import { RepoList } from '@/features/repos';
import { Screen, Segmented, type TabOption } from '@/ui';
import { useUrlParam } from '@/lib/url-state';
import { PullRequestFilters } from '../components/PullRequestFilters';
import { PullRequestList } from '../components/PullRequestList';
import { useListFilters } from '../hooks/useListFilters';
import styles from './CodePage.module.css';

type CodeTab = 'prs' | 'repos';

const TABS: readonly TabOption<CodeTab>[] = [
  { value: 'prs', label: 'Pull requests' },
  { value: 'repos', label: 'Repositories' },
];

/** The Code tab: pull requests (with filters) and the repository list. */
export default function CodePage() {
  const [tab, setTab] = useUrlParam<CodeTab>('tab', 'prs');
  const { filters, update, clear } = useListFilters();
  const client = useQueryClient();

  return (
    <Screen
      title="Code"
      large
      onRefresh={() => client.invalidateQueries({ type: 'active' })}
      toolbar={
        <Segmented
          options={TABS}
          value={tab === 'repos' ? 'repos' : 'prs'}
          onChange={setTab}
          label="Code"
        />
      }
    >
      {tab === 'repos' ? (
        <RepoList />
      ) : (
        <div className={styles.page}>
          <PullRequestFilters filters={filters} onChange={update} />
          <PullRequestList filters={filters} onClear={clear} />
        </div>
      )}
    </Screen>
  );
}
