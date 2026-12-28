import type { UseQueryResult } from '@tanstack/react-query';
import { GitCommitHorizontal } from 'lucide-react';
import type { CommitSummary } from '@pocket/shared';
import { Avatar, EmptyState, Group, ListRow, ListSkeleton, QueryView, RelativeTime } from '@/ui';
import { routes } from '@/lib/routes';
import styles from './CommitsTab.module.css';

interface CommitsTabProps {
  query: UseQueryResult<CommitSummary[]>;
  /** Repository name: commit screens are addressed by it. */
  repo: string;
}

/** The commits that make up the pull request, newest first as the server returns them. */
export function CommitsTab({ query, repo }: CommitsTabProps) {
  return (
    <QueryView
      query={query}
      skeleton={<ListSkeleton rows={5} />}
      isEmpty={(commits) => commits.length === 0}
      empty={
        <EmptyState
          icon={<GitCommitHorizontal size={26} />}
          title="No commits"
          description="This pull request has no commits yet."
        />
      }
    >
      {(commits) => (
        <Group>
          {commits.map((commit) => (
            <ListRow
              key={commit.id}
              wrap
              to={routes.commit(repo, commit.id)}
              leading={
                <Avatar
                  person={{ displayName: commit.author.name, imageUrl: commit.author.imageUrl }}
                  size={32}
                />
              }
              title={commit.title}
              subtitle={
                <>
                  {commit.author.name} · <RelativeTime value={commit.author.date} />
                </>
              }
              trailing={<code className={styles.sha}>{commit.shortId}</code>}
            />
          ))}
        </Group>
      )}
    </QueryView>
  );
}
