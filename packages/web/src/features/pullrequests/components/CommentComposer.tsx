import { useMemo, useState, type KeyboardEvent } from 'react';
import { AtSign, Send } from 'lucide-react';
import { findMentions, hasMentionCandidates } from '@pocket/shared';
import { useMentionAliases } from '@/api/meta';
import { Button, TextAreaField } from '@/ui';
import styles from './CommentComposer.module.css';

interface CommentComposerProps {
  label: string;
  placeholder?: string;
  submitLabel?: string;
  /** Resolves when the comment was saved; rejects to keep the text so nothing typed is lost. */
  onSubmit: (content: string) => Promise<unknown>;
  onCancel?: () => void;
  autoFocus?: boolean;
  rows?: number;
}

/** A text box with Cancel and Send. Used for replies, new threads and line comments. */
export function CommentComposer({
  label,
  placeholder,
  submitLabel = 'Comment',
  onSubmit,
  onCancel,
  autoFocus,
  rows = 3,
}: CommentComposerProps) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  // The server trims the comment before converting mentions, so preview exactly that text.
  const trimmed = text.trim();
  const canSend = trimmed.length > 0 && !pending;
  const { aliases, failed } = useMentionAliases();
  const tagged = useMemo(
    () => [...new Set(findMentions(trimmed, aliases).map((match) => match.alias))],
    [trimmed, aliases],
  );
  const unchecked = failed && hasMentionCandidates(trimmed);

  async function send() {
    if (!canSend) return;
    setPending(true);
    try {
      await onSubmit(text);
      setText('');
    } catch {
      // The mutation already reported the failure; keep the text so it can be retried.
    } finally {
      setPending(false);
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void send();
    }
  };

  return (
    <div className={styles.composer}>
      <TextAreaField
        label={label}
        placeholder={placeholder}
        hint="Markdown is supported."
        rows={rows}
        value={text}
        autoFocus={autoFocus}
        disabled={pending}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {tagged.length > 0 && (
        <p className={styles.tags} aria-live="polite">
          <AtSign size={14} aria-hidden />
          <span>Mentioning</span>
          {tagged.map((alias) => (
            <span key={alias} className={styles.tag}>
              @{alias}
            </span>
          ))}
        </p>
      )}
      {unchecked && (
        <p className={styles.tags} aria-live="polite">
          <AtSign size={14} aria-hidden />
          <span>Couldn't load mention names, so @mentions can't be previewed.</span>
        </p>
      )}
      <div className={styles.actions}>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button
          variant="primary"
          icon={<Send size={16} />}
          loading={pending}
          disabled={!canSend}
          onClick={() => void send()}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
