import { ChevronRight } from 'lucide-react';
import type { Readiness, ReadinessItem, ReadinessTarget } from '../model/readiness';
import { cx } from '@/lib/cx';
import tones from './tone.module.css';
import { ToneIcon } from './ToneIcon';
import styles from './ReadinessCard.module.css';

interface ReadinessCardProps {
  readiness: Readiness;
  onOpen: (target: ReadinessTarget) => void;
}

function Item({
  item,
  onOpen,
}: {
  item: ReadinessItem;
  onOpen: (target: ReadinessTarget) => void;
}) {
  const body = (
    <>
      <ToneIcon icon={item.icon} tone={item.tone} size={16} />
      <span className={styles.label}>{item.label}</span>
      {item.target && <ChevronRight size={16} className={styles.chevron} aria-hidden />}
    </>
  );
  const { target } = item;
  return (
    <li>
      {target ? (
        <button
          type="button"
          className={cx(styles.item, styles.link)}
          onClick={() => onOpen(target)}
        >
          {body}
        </button>
      ) : (
        <div className={styles.item}>{body}</div>
      )}
    </li>
  );
}

/** The answer to "can this merge?" at a glance, with a way into whatever is in the way. */
export function ReadinessCard({ readiness, onOpen }: ReadinessCardProps) {
  return (
    <section className={cx(styles.card, styles[readiness.tone])} aria-label="Readiness">
      <h2 className={cx(styles.title, tones[readiness.tone])}>
        <readiness.icon size={18} aria-hidden />
        <span>{readiness.title}</span>
      </h2>
      <ul className={styles.items}>
        {readiness.items.map((item) => (
          <Item key={item.key} item={item} onOpen={onOpen} />
        ))}
      </ul>
    </section>
  );
}
