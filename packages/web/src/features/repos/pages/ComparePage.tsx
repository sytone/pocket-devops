import { useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { GitCompareArrows } from 'lucide-react';
import { EmptyState, ErrorState, ListSkeleton, QueryView, Screen } from '@/ui';
import { useCompare, useRefreshRepo, useRepo } from '../api';
import { ComparePickers } from '../components/compare/ComparePickers';
import { CompareResult } from '../components/compare/CompareResult';
import { useBack } from '../hooks/useBack';
import { parseCompare, serializeCompare, type CompareRefs } from '../lib/compare';
import { repoUrl } from '../lib/urls';
import styles from './ComparePage.module.css';

/** /code/repos/:repo/compare?base=&target= — what one branch has that another lacks. */
export default function ComparePage() {
  const { repo = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const detail = useRepo(repo);
  const refresh = useRefreshRepo(repo);
  const back = useBack(repoUrl(repo));

  const defaultBranch = detail.data?.defaultBranch ?? '';
  const refs = parseCompare(params, detail.data?.defaultBranch);
  const { base, target } = refs;
  const ready = Boolean(base && target);
  const comparison = useCompare(repo, base?.name ?? '', target?.name ?? '', ready);

  // Choosing refs refines one screen rather than going somewhere, so it does not pile up history entries.
  const change = useCallback(
    (next: CompareRefs) => setParams(serializeCompare(next), { replace: true }),
    [setParams],
  );

  return (
    <Screen back={back} title="Compare" subtitle={repo} onRefresh={refresh}>
      {detail.isPending ? (
        <ListSkeleton rows={4} />
      ) : detail.isError ? (
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      ) : (
        <>
          <ComparePickers repo={repo} defaultBranch={defaultBranch} refs={refs} onChange={change} />
          {!target || !base ? (
            <EmptyState
              icon={<GitCompareArrows size={26} />}
              title="Choose a branch to compare"
              description={`Pick the branch whose changes you want to see against ${base?.name ?? 'the base'}.`}
            />
          ) : (
            <QueryView query={comparison} skeleton={<ListSkeleton rows={5} />}>
              {(data) => (
                <div className={styles.result}>
                  <CompareResult repo={repo} comparison={data} target={target} />
                </div>
              )}
            </QueryView>
          )}
        </>
      )}
    </Screen>
  );
}
