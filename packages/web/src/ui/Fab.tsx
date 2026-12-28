import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Fab.module.css';

interface FabProps {
  label: string;
  icon: ReactNode;
  to?: string;
  onClick?: () => void;
}

/** Primary create action, reachable with the thumb. Shows its label so it is not a mystery icon. */
export function Fab({ label, icon, to, onClick }: FabProps) {
  const content = (
    <>
      {icon}
      <span>{label}</span>
    </>
  );
  return to ? (
    <Link to={to} className={styles.fab}>
      {content}
    </Link>
  ) : (
    <button type="button" className={styles.fab} onClick={onClick}>
      {content}
    </button>
  );
}
