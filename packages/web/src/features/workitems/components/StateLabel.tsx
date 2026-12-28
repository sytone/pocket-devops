import { Badge, Dot } from '@/ui';
import { useTypeCatalog } from '../useTypeCatalog';
import styles from './StateLabel.module.css';

interface Props {
  type: string;
  state: string;
}

/** State as a coloured dot followed by its name, for dense meta lines. */
export function StateLabel({ type, state }: Props) {
  const tone = useTypeCatalog().tone(type, state);
  return (
    <span className={styles.label}>
      <Dot tone={tone} />
      <span className="truncate">{state}</span>
    </span>
  );
}

/** State as a pill, for headers where it is the key piece of information. */
export function StateBadge({ type, state }: Props) {
  const tone = useTypeCatalog().tone(type, state);
  return <Badge tone={tone}>{state}</Badge>;
}
