import { LoaderCircle, SendHorizontal } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useToast } from '@/ui';
import { useAddComment } from '../mutations';
import { validateComment } from '../model/validation';
import styles from './CommentComposer.module.css';

interface Props {
  workItemId: number;
  /** Called after the comment is stored, so the list can scroll to it. */
  onPosted?: () => void;
}

const MAX_HEIGHT = 144;

/** Sticky reply box at the bottom of the discussion. Keeps what was typed if posting fails. */
export function CommentComposer({ workItemId, onPosted }: Props) {
  const add = useAddComment(workItemId);
  const toast = useToast();
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const error = validateComment(text);
  const canSend = text.trim().length > 0 && !error && !add.isPending;

  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [text]);

  const send = async () => {
    if (!canSend) return;
    try {
      await add.mutateAsync({ text: text.trim() });
    } catch {
      return; // the mutation has already told the user why; the text stays for another try
    }
    setText('');
    toast.success('Comment posted.');
    onPosted?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void send();
    }
  };

  return (
    <form
      className={styles.composer}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.row}>
        <textarea
          ref={field}
          className={styles.input}
          rows={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Add a comment"
          aria-label="Add a comment"
          disabled={add.isPending}
        />
        <button type="submit" className={styles.send} disabled={!canSend} aria-label="Post comment">
          {add.isPending ? (
            <LoaderCircle size={20} className={styles.spin} aria-hidden />
          ) : (
            <SendHorizontal size={20} aria-hidden />
          )}
        </button>
      </div>
    </form>
  );
}
