import type { ReactNode } from 'react';
import { ListRow } from '@/ui';
import styles from './FormRow.module.css';

interface Props {
  label: string;
  /** Text shown for the current choice; falls back to the muted placeholder. */
  value?: string;
  placeholder?: string;
  /** An icon, avatar or type tile. It is centred in a fixed column so every label lines up. */
  leading: ReactNode;
  onClick: () => void;
}

/** A tappable form row that shows its label with the current choice on the right and opens a picker. */
export function FormRow({ label, value, placeholder = 'Not set', leading, onClick }: Props) {
  return (
    <ListRow
      title={label}
      leading={<span className={styles.lead}>{leading}</span>}
      onClick={onClick}
      trailing={
        <span className={value ? styles.value : styles.placeholder}>{value ?? placeholder}</span>
      }
    />
  );
}
