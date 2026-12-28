import type { CommitSummary } from '@pocket/shared';
import { Avatar, ListRow, RelativeTime } from '@/ui';
import { commitUrl } from '../lib/urls';
import { shortSha } from '../lib/version';
import styles from './CommitRow.module.css';

interface CommitRowProps {
  repo: string;
  commit: CommitSummary;
}

/** One commit in a history list: title, who and when, and the short id. */
export function CommitRow({ repo, commit }: CommitRowProps) {
  const author = { displayName: commit.author.name, imageUrl: commit.author.imageUrl };
  return (
    <ListRow
      wrap
      to={commitUrl(repo, commit.id)}
      title={commit.title || '(no message)'}
      meta={
        <>
          <span className={styles.author}>
            <Avatar person={author} size={20} />
            <span className="truncate">{commit.author.name}</span>
          </span>
          <RelativeTime value={commit.author.date} />
          <span className={styles.sha}>{shortSha(commit.id)}</span>
        </>
      }
    />
  );
}
