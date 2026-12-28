import { Hash, GitPullRequest } from 'lucide-react';
import { routes } from '@/lib/routes';
import { Group, ListRow } from '@/ui';

/** "1234" typed into search: offer to open that work item or pull request directly. */
export function JumpToNumber({ id }: { id: number }) {
  return (
    <Group>
      <ListRow
        to={routes.workItem(id)}
        leading={<Hash size={18} />}
        title={`Open work item ${id}`}
      />
      <ListRow
        to={routes.pullRequest(id)}
        leading={<GitPullRequest size={18} />}
        title={`Open pull request ${id}`}
      />
    </Group>
  );
}
