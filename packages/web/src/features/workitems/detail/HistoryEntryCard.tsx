import { CirclePlus, Link2, PenLine } from 'lucide-react';
import { Avatar, RelativeTime } from '@/ui';
import type { HistoryEntry } from '../model/history';
import { ChangeLine, LinkChangeLine } from './ChangeLine';
import styles from './HistoryEntryCard.module.css';

const ICONS = {
  created: <CirclePlus size={14} aria-hidden />,
  updated: <PenLine size={14} aria-hidden />,
  links: <Link2 size={14} aria-hidden />,
} as const;

function summary(entry: HistoryEntry): string {
  if (entry.kind === 'created')
    return entry.createdAs ? `created this ${entry.createdAs}` : 'created this item';
  if (entry.kind === 'links') return 'changed links';
  return 'updated';
}

/** One revision on the timeline: who did it, when, and every change that was made. */
export function HistoryEntryCard({ entry }: { entry: HistoryEntry }) {
  return (
    <li className={styles.entry}>
      <span className={styles.rail} aria-hidden>
        <span className={styles.marker}>{ICONS[entry.kind]}</span>
      </span>
      <div className={styles.card}>
        <header className={styles.head}>
          <Avatar person={entry.by} size={20} />
          <span className={styles.who}>
            <strong>{entry.by.displayName}</strong> {summary(entry)}
          </span>
        </header>
        <div className={styles.when}>
          {entry.date ? <RelativeTime value={entry.date} /> : 'Date unknown'}
          <span aria-hidden> · </span>
          <span>Revision {entry.rev}</span>
        </div>
        {(entry.changes.length > 0 ||
          entry.linksAdded.length > 0 ||
          entry.linksRemoved.length > 0) && (
          <ul className={styles.changes}>
            {entry.changes.map((change) => (
              <ChangeLine key={change.field} change={change} />
            ))}
            {entry.linksAdded.map((text, index) => (
              <LinkChangeLine key={`add-${index}`} text={text} />
            ))}
            {entry.linksRemoved.map((text, index) => (
              <LinkChangeLine key={`remove-${index}`} text={text} removed />
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
