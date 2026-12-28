import { useMemo, useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { FileSearch, List, ListTree } from 'lucide-react';
import type { PullRequestChanges, PullRequestThread } from '@pocket/shared';
import { EmptyState, IconButton, ListSkeleton, QueryView, SearchField } from '@/ui';
import { useIterations } from '../api';
import type { DiffRoute } from '../hooks/useDiffRoute';
import { countChanges, filterFiles, orderedFiles } from '../model/files';
import { countThreadsByFile } from '../model/threads';
import { ChangeSummary } from './ChangeSummary';
import { ChangedFilesTree } from './ChangedFilesTree';
import { DiffScreen } from './DiffScreen';
import { IterationPicker } from './IterationPicker';
import styles from './FilesTab.module.css';

interface FilesTabProps {
  prId: number;
  changes: UseQueryResult<PullRequestChanges>;
  threads: readonly PullRequestThread[];
  route: DiffRoute;
}

/** Changed files (tree or flat, searchable, per iteration); opening one shows its diff full screen. */
export function FilesTab({ prId, changes, threads, route }: FilesTabProps) {
  const iterations = useIterations(prId);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'tree' | 'flat'>('tree');
  const threadCounts = useMemo(() => countThreadsByFile(threads), [threads]);
  const files = useMemo(
    () => (changes.data ? orderedFiles(changes.data.changes) : []),
    [changes.data],
  );

  return (
    <div className={styles.stack}>
      <QueryView query={changes} skeleton={<ListSkeleton rows={6} />}>
        {(data) => {
          const counts = countChanges(data.changes);
          const matches = filterFiles(files, query);
          return (
            <>
              <div className={styles.controls}>
                <div className={styles.search}>
                  <SearchField
                    value={query}
                    onChange={setQuery}
                    label="Filter files"
                    placeholder="Filter files by name or folder"
                    debounceMs={150}
                  />
                </div>
                <IconButton
                  label={mode === 'tree' ? 'Show as flat list' : 'Show as folders'}
                  onClick={() => setMode(mode === 'tree' ? 'flat' : 'tree')}
                >
                  {mode === 'tree' ? <List size={20} /> : <ListTree size={20} />}
                </IconButton>
              </div>
              <div className={styles.meta}>
                <IterationPicker
                  iterations={iterations.data ?? []}
                  value={route.iteration}
                  onChange={route.setIteration}
                />
                <ChangeSummary counts={counts} />
              </div>
              {data.truncated && (
                <p className={styles.notice} role="status">
                  This pull request changes more files than can be listed here. The list is cut
                  short; open the full diff in Azure DevOps to see the rest.
                </p>
              )}
              {counts.total === 0 ? (
                <EmptyState
                  title="No file changes"
                  description="This pull request does not change any files."
                />
              ) : matches.length === 0 ? (
                <EmptyState
                  icon={<FileSearch size={26} />}
                  title="No matching files"
                  description={`Nothing in the changes matches “${query.trim()}”.`}
                />
              ) : (
                <ChangedFilesTree
                  changes={data.changes}
                  query={query}
                  mode={mode}
                  threads={threadCounts}
                  onOpen={(file) => route.open({ file })}
                />
              )}
            </>
          );
        }}
      </QueryView>
      {route.path && (
        <DiffScreen
          prId={prId}
          path={route.path}
          iteration={route.iteration}
          files={files}
          threads={threads}
          focusThread={route.thread}
          onClose={route.close}
          onMove={route.move}
        />
      )}
    </div>
  );
}
