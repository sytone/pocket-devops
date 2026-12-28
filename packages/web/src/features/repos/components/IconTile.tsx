import type { ReactNode } from 'react';
import type { Tone } from '@pocket/shared';
import { cx } from '@/lib/cx';
import styles from './IconTile.module.css';

interface IconTileProps {
  tone?: Tone;
  /** Edge length in px. */
  size?: number;
  /** Accessible name; leave out when a label sits right next to the tile. */
  label?: string;
  children: ReactNode;
}

/** Rounded, softly coloured square that frames an icon. Shared by file, change, repo and ref rows. */
export function IconTile({ tone = 'neutral', size = 36, label, children }: IconTileProps) {
  return (
    <span
      className={cx(styles.tile, styles[tone])}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {children}
    </span>
  );
}
