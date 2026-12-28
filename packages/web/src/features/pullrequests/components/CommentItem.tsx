import { displayMentions, type PullRequestComment } from '@pocket/shared';
import { useMentionAliases } from '@/api/meta';
import { Avatar, Markdown, RelativeTime } from '@/ui';
import styles from './CommentItem.module.css';

/** One comment: who, when, and the Markdown body. Deleted comments keep their place in the thread. */
export function CommentItem({ comment }: { comment: PullRequestComment }) {
  const { aliases } = useMentionAliases();
  const content = comment.content ? displayMentions(comment.content, aliases).trim() : undefined;
  return (
    <div className={styles.comment}>
      <Avatar person={comment.author} size={24} />
      <div className={styles.main}>
        <p className={styles.head}>
          <strong className={styles.author}>{comment.author.displayName}</strong>
          <RelativeTime value={comment.publishedDate} />
        </p>
        {comment.isDeleted ? (
          <p className={styles.deleted}>This comment was deleted.</p>
        ) : content ? (
          <div className={styles.body}>
            <Markdown source={content} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
