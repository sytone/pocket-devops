import { GitCommitHorizontal } from 'lucide-react';
import { Group, ListRow, Section, Skeleton } from '@/ui';
import { useCommit } from '../../api';
import { parentLabel } from '../../lib/commits';
import { commitUrl } from '../../lib/urls';
import { shortSha } from '../../lib/version';
import { IconTile } from '../IconTile';
import styles from './ParentRows.module.css';

interface ParentRowsProps {
  repo: string;
  parents: readonly string[];
}

/** Links to the commit(s) this one builds on; a merge has more than one. */
export function ParentRows({ repo, parents }: ParentRowsProps) {
  if (parents.length === 0) return null;
  return (
    <Section title={parents.length > 1 ? 'Parents' : 'Parent'}>
      <Group>
        {parents.map((id, index) => (
          <ParentRow key={id} repo={repo} id={id} label={parentLabel(index, parents.length)} />
        ))}
      </Group>
    </Section>
  );
}

function ParentRow({ repo, id, label }: { repo: string; id: string; label: string }) {
  const parent = useCommit(repo, id);
  return (
    <ListRow
      to={commitUrl(repo, id)}
      leading={
        <IconTile size={32}>
          <GitCommitHorizontal size={18} />
        </IconTile>
      }
      title={
        parent.data ? (
          parent.data.title || '(no message)'
        ) : parent.isError ? (
          'Open parent commit'
        ) : (
          <Skeleton width="70%" height={15} />
        )
      }
      subtitle={
        <>
          {label} · <span className={styles.sha}>{shortSha(id)}</span>
        </>
      }
    />
  );
}
