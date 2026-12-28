import { Tag } from 'lucide-react';
import { ListRow } from '@/ui';
import { repoUrl } from '../lib/urls';
import { IconTile } from './IconTile';
import { RefListTab } from './RefListTab';

/** Tags; tapping one browses the repository as it was at that tag. */
export function TagsTab({ repo }: { repo: string }) {
  return (
    <RefListTab
      repo={repo}
      kind="tags"
      noun={{ singular: 'tag', plural: 'tags' }}
      capNote="Showing the oldest 100 tags. Search to find a specific one."
      renderRow={(tag) => (
        <ListRow
          key={tag.fullName}
          leading={
            <IconTile tone="warning">
              <Tag size={19} />
            </IconTile>
          }
          title={tag.name}
          subtitle={tag.creator?.displayName ? `Tagged by ${tag.creator.displayName}` : undefined}
          to={repoUrl(repo, { ref: { kind: 'tag', name: tag.name } })}
        />
      )}
    />
  );
}
