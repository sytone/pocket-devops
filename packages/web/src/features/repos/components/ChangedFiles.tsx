import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { FileChange, FileDiff } from '@pocket/shared';
import { EmptyState, Group, LoadMore, SearchField, Section } from '@/ui';
import { fileChangesOnly, filterChanges, summarizeChanges } from '../lib/changes';
import { Banner } from './Banner';
import { ChangedFileItem, type DiffStat } from './ChangedFileItem';
import type { DiffLoaded } from './DiffPanels';
import styles from './ChangedFiles.module.css';

const FILTER_THRESHOLD = 12;
const PAGE = 100;

interface ChangedFilesProps {
  changes: readonly FileChange[];
  /** The server only returns the first part of very large changes. */
  truncated: boolean;
  /** Where the complete change can be seen when it was truncated. */
  webUrl?: string;
  /** Link to the file at this version; `undefined` for files that do not exist there. */
  fileHref: (change: FileChange) => string | undefined;
  /** The diff of one file; `onLoaded` feeds the +/- counts shown in the row. */
  renderDiff: (change: FileChange, onLoaded: DiffLoaded) => ReactNode;
}

/** Changed-file list shared by commits and branch comparisons. Each file expands to its own diff. */
export function ChangedFiles({
  changes,
  truncated,
  webUrl,
  fileHref,
  renderDiff,
}: ChangedFilesProps) {
  const files = useMemo(() => fileChangesOnly(changes), [changes]);
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(PAGE);
  // A single changed file is the point of looking, so it starts open.
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(files.length === 1 && files[0] ? [files[0].path] : []),
  );
  const [stats, setStats] = useState<Readonly<Record<string, DiffStat>>>({});

  const visible = useMemo(() => filterChanges(files, filter), [files, filter]);
  const shown = visible.slice(0, limit);

  const toggle = useCallback((path: string) => {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  }, []);

  const recordStat = useCallback((path: string, diff: FileDiff) => {
    setStats((current) =>
      current[path]
        ? current
        : { ...current, [path]: { additions: diff.additions, deletions: diff.deletions } },
    );
  }, []);

  if (files.length === 0) {
    return (
      <EmptyState
        title="No file changes"
        description="This change does not modify any files, for example a merge with nothing new."
      />
    );
  }

  return (
    <Section title="Changed files" count={files.length}>
      <p className={styles.summary}>{summarizeChanges(files)}</p>
      {files.length > FILTER_THRESHOLD && (
        <SearchField
          value={filter}
          onChange={setFilter}
          placeholder="Filter changed files"
          label="Filter changed files"
          debounceMs={0}
        />
      )}
      {visible.length === 0 ? (
        <EmptyState
          title="No matches"
          description={`No changed path contains “${filter.trim()}”.`}
        />
      ) : (
        <Group>
          {shown.map((change) => (
            <ChangedFileItem
              key={`${change.changeType}:${change.path}`}
              change={change}
              open={open.has(change.path)}
              onToggle={() => toggle(change.path)}
              stat={stats[change.path]}
              fileHref={change.changeType === 'delete' ? undefined : fileHref(change)}
            >
              {renderDiff(change, (diff) => recordStat(change.path, diff))}
            </ChangedFileItem>
          ))}
        </Group>
      )}
      <LoadMore
        hasMore={visible.length > limit}
        loading={false}
        onLoad={() => setLimit((value) => value + PAGE)}
        label="Show more files"
      />
      {truncated && (
        <Banner
          tone="warning"
          action={
            webUrl ? (
              <a href={webUrl} target="_blank" rel="noreferrer">
                View everything in Azure DevOps
              </a>
            ) : undefined
          }
        >
          This change touches more files than can be listed here.
        </Banner>
      )}
    </Section>
  );
}
