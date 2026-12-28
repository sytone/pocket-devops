import { useEffect } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { FileDiff } from '@pocket/shared';
import { DiffView, QueryView, Skeleton } from '@/ui';
import { useCommitDiff, useCompareDiff } from '../api';
import styles from './DiffPanels.module.css';

export type DiffLoaded = (diff: FileDiff) => void;

interface DiffPanelProps {
  query: UseQueryResult<FileDiff>;
  onLoaded?: DiffLoaded;
}

/** Loading, error and content states of one file's diff. */
export function DiffPanel({ query, onLoaded }: DiffPanelProps) {
  const { data } = query;
  useEffect(() => {
    if (data) onLoaded?.(data);
  }, [data, onLoaded]);

  return (
    <QueryView query={query} skeleton={<DiffSkeleton />}>
      {(diff) => <DiffView diff={diff} />}
    </QueryView>
  );
}

function DiffSkeleton() {
  return (
    <div className={styles.skeleton} role="status" aria-label="Loading changes">
      {[92, 70, 84, 58, 76].map((width, index) => (
        <Skeleton key={index} width={`${width}%`} height={12} />
      ))}
    </div>
  );
}

interface CommitDiffPanelProps {
  repo: string;
  commitId: string;
  path: string;
  onLoaded?: DiffLoaded;
}

export function CommitDiffPanel({ repo, commitId, path, onLoaded }: CommitDiffPanelProps) {
  return <DiffPanel query={useCommitDiff(repo, commitId, path)} onLoaded={onLoaded} />;
}

interface CompareDiffPanelProps {
  repo: string;
  base: string;
  target: string;
  path: string;
  onLoaded?: DiffLoaded;
}

export function CompareDiffPanel({ repo, base, target, path, onLoaded }: CompareDiffPanelProps) {
  return <DiffPanel query={useCompareDiff(repo, base, target, path)} onLoaded={onLoaded} />;
}
