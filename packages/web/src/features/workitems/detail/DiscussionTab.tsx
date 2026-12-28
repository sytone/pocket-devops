import { MessageSquare } from 'lucide-react';
import { useRef } from 'react';
import { EmptyState, Group, QueryView, Skeleton } from '@/ui';
import { useComments } from '../api';
import { BottomBarLayout } from '../components/BottomBarLayout';
import { CommentComposer } from './CommentComposer';
import { CommentItem } from './CommentItem';
import styles from './DiscussionTab.module.css';

const TOOLBAR_HEIGHT = '57px'; // tabs row + padding + border of Screen's sticky toolbar
const CHROME = `calc(var(--safe-top) + var(--topbar-h) + ${TOOLBAR_HEIGHT} + var(--s-3))`;

function CommentsSkeleton() {
  return (
    <Group>
      {[0, 1, 2].map((index) => (
        <div key={index} className={styles.skeleton}>
          <Skeleton width={32} height={32} radius="50%" />
          <div className={styles.skeletonLines}>
            <Skeleton width="40%" height={12} />
            <Skeleton width="90%" height={14} />
            <Skeleton width="60%" height={14} />
          </div>
        </div>
      ))}
    </Group>
  );
}

/** Comments, oldest first, with the reply box pinned to the bottom of the screen. */
export function DiscussionTab({ workItemId }: { workItemId: number }) {
  const comments = useComments(workItemId);
  const end = useRef<HTMLDivElement>(null);
  const scrollToEnd = () =>
    requestAnimationFrame(() =>
      end.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );

  return (
    <BottomBarLayout
      chrome={CHROME}
      bar={<CommentComposer workItemId={workItemId} onPosted={scrollToEnd} />}
    >
      <QueryView
        query={comments}
        skeleton={<CommentsSkeleton />}
        isEmpty={(data) => data.length === 0}
        empty={
          <EmptyState
            icon={<MessageSquare size={26} />}
            title="No comments yet"
            description="Start the discussion with the box below."
          />
        }
      >
        {(data) => (
          <Group>
            {data.map((comment) => (
              <CommentItem key={comment.id} comment={comment} />
            ))}
          </Group>
        )}
      </QueryView>
      <div ref={end} />
    </BottomBarLayout>
  );
}
