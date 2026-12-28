import { useMemo, useState } from 'react';
import type { TreeEntry } from '@pocket/shared';
import { EmptyState, Group, ListRow, LoadMore, SearchField } from '@/ui';
import { formatBytes } from '@/lib/format';
import { filterEntries } from '../lib/paths';
import { fileUrl, repoUrl } from '../lib/urls';
import type { RefSelection } from '../lib/version';
import { FileTypeIcon } from './FileTypeIcon';
import styles from './TreeList.module.css';

/** Rendering thousands of rows at once is slow on a phone; folders this big are shown a page at a time. */
const PAGE = 200;
const FILTER_THRESHOLD = 15;

interface TreeListProps {
  repo: string;
  gitRef?: RefSelection;
  entries: readonly TreeEntry[];
}

/** Folder contents: folders first, then files. Tapping a folder opens it, tapping a file opens the viewer. */
export function TreeList({ repo, gitRef, entries }: TreeListProps) {
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const matches = useMemo(() => filterEntries(entries, filter), [entries, filter]);
  const visible = matches.slice(0, limit);

  return (
    <div className={styles.root}>
      {entries.length > FILTER_THRESHOLD && (
        <SearchField
          value={filter}
          onChange={setFilter}
          placeholder="Filter this folder"
          label="Filter this folder"
          debounceMs={0}
        />
      )}
      {matches.length === 0 ? (
        <EmptyState
          title="No matches"
          description={`Nothing in this folder contains “${filter.trim()}”.`}
        />
      ) : (
        <Group>
          {visible.map((entry) => (
            <ListRow
              key={entry.path}
              leading={<FileTypeIcon name={entry.name} isFolder={entry.isFolder} />}
              title={entry.name}
              trailing={
                entry.isFolder || entry.size === undefined ? undefined : (
                  <span className={styles.size}>{formatBytes(entry.size)}</span>
                )
              }
              to={
                entry.isFolder
                  ? repoUrl(repo, { ref: gitRef, path: entry.path })
                  : fileUrl(repo, entry.path, { ref: gitRef })
              }
            />
          ))}
        </Group>
      )}
      <LoadMore
        hasMore={matches.length > limit}
        loading={false}
        onLoad={() => setLimit((value) => value + PAGE)}
        label={`Show ${Math.min(PAGE, matches.length - limit)} more`}
      />
    </div>
  );
}
