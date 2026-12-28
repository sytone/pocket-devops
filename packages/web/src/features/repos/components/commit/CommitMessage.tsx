import { useState } from 'react';
import { splitMessage } from '../../lib/commits';
import styles from './CommitMessage.module.css';

const COLLAPSE_LINES = 10;
const COLLAPSE_CHARS = 700;

interface CommitMessageProps {
  message: string;
  title?: string;
}

/** The full commit message: subject as a heading, body with its own line breaks, long bodies folded. */
export function CommitMessage({ message, title }: CommitMessageProps) {
  const parts = splitMessage(message, title);
  const [expanded, setExpanded] = useState(false);
  const long = parts.body.split('\n').length > COLLAPSE_LINES || parts.body.length > COLLAPSE_CHARS;

  return (
    <header className={styles.root}>
      <h2 className={styles.title}>{parts.title || 'No message'}</h2>
      {parts.body && (
        <>
          <p className={long && !expanded ? styles.folded : styles.body}>{parts.body}</p>
          {long && (
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? 'Show less' : 'Show full message'}
            </button>
          )}
        </>
      )}
    </header>
  );
}
