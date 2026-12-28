import { GitCommitHorizontal } from 'lucide-react';
import { Avatar, EmptyState, ErrorState, Group, ListRow, ListSkeleton, RelativeTime } from '@/ui';
import type { BuildChange } from '@pocket/shared';
import { useChanges } from '../api';
import { commitPath } from '../model/links';
import { firstLine, shortSha } from '../model/run';

function ChangeRow({ change, repo }: { change: BuildChange; repo: string | undefined }) {
  // The gateway only fills webUrl for Git commits, so it doubles as "this id is a commit in a repo we can open".
  const to = change.webUrl ? commitPath(repo, change.id) : undefined;
  const who = change.author ?? 'Unknown author';
  return (
    <ListRow
      wrap
      to={to}
      leading={
        change.author ? (
          <Avatar person={{ displayName: who }} size={32} />
        ) : (
          <GitCommitHorizontal size={20} aria-hidden />
        )
      }
      title={firstLine(change.message) || 'No message'}
      subtitle={
        <>
          <span className="mono">{shortSha(change.id)}</span> · {who}
          {change.timestamp && (
            <>
              {' · '}
              <RelativeTime value={change.timestamp} />
            </>
          )}
        </>
      }
    />
  );
}

/** The commits that triggered this run, newest first as Azure DevOps reports them. */
export function ChangesTab({ runId, repo }: { runId: number; repo: string | undefined }) {
  const changes = useChanges(runId);
  if (changes.isPending) return <ListSkeleton rows={3} />;
  if (!changes.data)
    return <ErrorState error={changes.error} onRetry={() => void changes.refetch()} />;
  if (changes.data.length === 0) {
    return (
      <EmptyState
        icon={<GitCommitHorizontal size={28} />}
        title="No changes"
        description="This run has no associated commits. Manual and scheduled runs often have none."
      />
    );
  }
  return (
    <Group>
      {changes.data.map((change) => (
        <ChangeRow key={change.id} change={change} repo={repo} />
      ))}
    </Group>
  );
}
