import type { WorkItemComment } from '@pocket/shared';
import { Avatar, Html, RelativeTime } from '@/ui';
import styles from './CommentItem.module.css';

/** One comment: who, when, and the HTML body. */
export function CommentItem({ comment }: { comment: WorkItemComment }) {
  return (
    <article className={styles.comment}>
      <Avatar person={comment.createdBy} size={32} />
      <div className={styles.main}>
        <header className={styles.head}>
          <span className={styles.name}>{comment.createdBy.displayName}</span>
          <RelativeTime value={comment.createdDate} />
          {comment.isEdited && <span className={styles.edited}>edited</span>}
        </header>
        <Html html={comment.text} className={styles.body} />
      </div>
    </article>
  );
}
