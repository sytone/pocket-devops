import { useState } from 'react';
import { FileCode, MessageSquareReply } from 'lucide-react';
import type { PullRequestThread } from '@pocket/shared';
import { Badge, Button } from '@/ui';
import { cx } from '@/lib/cx';
import { useReply } from '../mutations';
import { formatAnchor } from '../model/anchors';
import { displayPath } from '../model/paths';
import { rootCommentId, threadStatusPresentation } from '../model/threads';
import { baseName } from '@/lib/format';
import { CommentComposer } from './CommentComposer';
import { CommentItem } from './CommentItem';
import { ThreadStatusActions } from './ThreadStatusActions';
import styles from './ThreadCard.module.css';

interface ThreadCardProps {
  prId: number;
  thread: PullRequestThread;
  /** Makes the file reference a link (Comments tab). */
  onOpenAnchor?: (thread: PullRequestThread) => void;
  /** Shows the file reference as plain text, for threads whose line is not drawn in the diff. */
  showAnchor?: boolean;
  highlighted?: boolean;
}

function AnchorLink({
  thread,
  onOpen,
}: {
  thread: PullRequestThread;
  onOpen?: (thread: PullRequestThread) => void;
}) {
  const { anchor } = thread;
  if (!anchor) return null;
  const content = (
    <>
      <FileCode size={14} aria-hidden />
      <span className={styles.anchorText}>
        {baseName(anchor.filePath)} · {formatAnchor(anchor)}
      </span>
    </>
  );
  if (!onOpen) {
    return <span className={styles.anchor}>{content}</span>;
  }
  return (
    <button
      type="button"
      className={cx(styles.anchor, styles.anchorLink)}
      onClick={() => onOpen(thread)}
      title={displayPath(anchor.filePath)}
    >
      {content}
    </button>
  );
}

/** A conversation: status, optional file reference, every comment, and the controls to answer or close it. */
export function ThreadCard({
  prId,
  thread,
  onOpenAnchor,
  showAnchor,
  highlighted,
}: ThreadCardProps) {
  const [replying, setReplying] = useState(false);
  const reply = useReply(prId);
  const status = threadStatusPresentation(thread.status);
  const StatusIcon = status.icon;
  const parent = rootCommentId(thread);
  const comments = thread.comments.filter((comment) => !comment.isDeleted);

  return (
    <article
      id={`thread-${thread.id}`}
      className={cx(styles.card, highlighted && styles.highlighted)}
    >
      <header className={styles.head}>
        <Badge tone={status.tone} icon={<StatusIcon aria-hidden />}>
          {status.label}
        </Badge>
        {(onOpenAnchor || showAnchor) && <AnchorLink thread={thread} onOpen={onOpenAnchor} />}
      </header>

      <div className={styles.comments}>
        {comments.map((comment) => (
          <CommentItem key={comment.id} comment={comment} />
        ))}
      </div>

      {!thread.isSystem && (
        <footer className={styles.actions}>
          {parent !== undefined && !replying && (
            <Button
              size="sm"
              variant="ghost"
              icon={<MessageSquareReply size={16} />}
              onClick={() => setReplying(true)}
            >
              Reply
            </Button>
          )}
          <ThreadStatusActions prId={prId} thread={thread} />
        </footer>
      )}

      {replying && parent !== undefined && (
        <CommentComposer
          label="Reply"
          placeholder="Write a reply"
          submitLabel="Reply"
          autoFocus
          onCancel={() => setReplying(false)}
          onSubmit={async (content) => {
            await reply.mutateAsync({ threadId: thread.id, content, parentCommentId: parent });
            setReplying(false);
          }}
        />
      )}
    </article>
  );
}
