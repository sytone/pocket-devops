import type { ReactNode } from 'react';
import { Sheet } from '@/ui';
import { useCreateThread } from '../mutations';
import type { NewThread } from '../model/payloads';
import { CommentComposer } from './CommentComposer';

interface NewThreadSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Says where the comment will land (file, line, the code itself). */
  context?: ReactNode;
  prId: number;
  /** Where to anchor the thread; absent anchors mean a general comment. */
  target: Pick<NewThread, 'filePath' | 'line' | 'side'>;
}

/** Composer for a comment on a file or a line, opened from the diff screen. */
export function NewThreadSheet({
  open,
  onClose,
  title,
  context,
  prId,
  target,
}: NewThreadSheetProps) {
  const create = useCreateThread(prId);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {context}
      <CommentComposer
        label="Comment"
        placeholder="Write your comment"
        rows={4}
        onCancel={onClose}
        onSubmit={async (content) => {
          await create.mutateAsync({ content, ...target });
          onClose();
        }}
      />
    </Sheet>
  );
}
