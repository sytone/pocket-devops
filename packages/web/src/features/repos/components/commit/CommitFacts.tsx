import { GitCommitHorizontal } from 'lucide-react';
import type { CommitSummary, GitUser } from '@pocket/shared';
import { Avatar, Group, ListRow } from '@/ui';
import { formatDateTime } from '@/lib/format';
import { committerDiffers } from '../../lib/commits';
import { CopyButton } from '../CopyButton';
import { IconTile } from '../IconTile';
import styles from './CommitFacts.module.css';

function PersonRow({ role, user }: { role: string; user: GitUser }) {
  return (
    <ListRow
      leading={<Avatar person={{ displayName: user.name, imageUrl: user.imageUrl }} size={32} />}
      title={user.name}
      subtitle={`${role} ${formatDateTime(user.date)}`}
    />
  );
}

/** Who wrote the commit, who committed it when that differs, and its full id. */
export function CommitFacts({ commit }: { commit: CommitSummary }) {
  return (
    <Group>
      <PersonRow role="Authored" user={commit.author} />
      {commit.committer && committerDiffers(commit.author, commit.committer) && (
        <PersonRow role="Committed" user={commit.committer} />
      )}
      <ListRow
        wrap
        leading={
          <IconTile size={32}>
            <GitCommitHorizontal size={18} />
          </IconTile>
        }
        title={<span className={styles.sha}>{commit.id}</span>}
        subtitle="Commit id"
        trailing={<CopyButton text={commit.id} label="Copy commit id" message="Commit id copied" />}
      />
    </Group>
  );
}
