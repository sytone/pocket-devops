import { useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import type { PullRequestThread } from '@pocket/shared';
import { ChipRow, EmptyState, ListSkeleton, QueryView, Toggle } from '@/ui';
import { useUrlParam } from '@/lib/url-state';
import { asThreadFilter, countThreads, filterThreads, type ThreadFilter } from '../model/threads';
import { NewCommentCard } from './NewCommentCard';
import { ThreadCard } from './ThreadCard';
import styles from './CommentsTab.module.css';

interface CommentsTabProps {
  prId: number;
  query: UseQueryResult<PullRequestThread[]>;
  onOpenAnchor: (thread: PullRequestThread) => void;
}

const EMPTY: Record<ThreadFilter, { title: string; description: string }> = {
  active: { title: 'No open comments', description: 'Nothing needs attention right now.' },
  resolved: {
    title: 'No resolved comments',
    description: 'Resolved conversations will appear here.',
  },
  all: { title: 'No comments yet', description: 'Start the conversation below.' },
};

/** Conversations on the pull request (oldest first, like a timeline), filterable, plus a box to start a new one. */
export function CommentsTab({ prId, query, onOpenAnchor }: CommentsTabProps) {
  const [rawFilter, setFilter] = useUrlParam<string>('filter', 'active');
  const filter = asThreadFilter(rawFilter);
  const [showSystem, setShowSystem] = useState(false);

  return (
    <div className={styles.stack}>
      <QueryView query={query} skeleton={<ListSkeleton rows={4} />}>
        {(threads) => {
          const counts = countThreads(threads);
          const visible = filterThreads(threads, filter, showSystem);
          const hasSystem = threads.some((thread) => thread.isSystem);
          return (
            <>
              <ChipRow
                label="Comment filter"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'active', label: `Active · ${counts.active}` },
                  { value: 'resolved', label: `Resolved · ${counts.resolved}` },
                  { value: 'all', label: `All · ${counts.all}` },
                ]}
              />
              {hasSystem && (
                <Toggle
                  label="Show system activity"
                  description="Pushes, votes and other automatic updates."
                  checked={showSystem}
                  onChange={setShowSystem}
                />
              )}
              {visible.length === 0 ? (
                <EmptyState icon={<MessageSquare size={26} />} {...EMPTY[filter]} />
              ) : (
                <div className={styles.list}>
                  {visible.map((thread) => (
                    <ThreadCard
                      key={thread.id}
                      prId={prId}
                      thread={thread}
                      onOpenAnchor={thread.anchor ? onOpenAnchor : undefined}
                    />
                  ))}
                </div>
              )}
            </>
          );
        }}
      </QueryView>
      <NewCommentCard prId={prId} />
    </div>
  );
}
