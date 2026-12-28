import type { Tone } from '@pocket/shared';
import { Dot } from '@/ui';
import styles from './StateHeading.module.css';

/** Section heading for a state group: coloured dot plus the state name. */
export function StateHeading({ tone, state }: { tone: Tone; state: string }) {
  return (
    <span className={styles.heading}>
      <Dot tone={tone} />
      {state}
    </span>
  );
}
