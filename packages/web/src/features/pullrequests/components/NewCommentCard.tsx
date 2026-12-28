import { Section } from '@/ui';
import { useCreateThread } from '../mutations';
import { CommentComposer } from './CommentComposer';
import styles from './NewCommentCard.module.css';

/** Starts a general (not file-anchored) conversation on the pull request. */
export function NewCommentCard({ prId }: { prId: number }) {
  const create = useCreateThread(prId);
  return (
    <Section title="Add a comment">
      <div className={styles.card}>
        <CommentComposer
          label="Comment"
          placeholder="Share feedback with the author"
          onSubmit={(content) => create.mutateAsync({ content })}
        />
      </div>
    </Section>
  );
}
