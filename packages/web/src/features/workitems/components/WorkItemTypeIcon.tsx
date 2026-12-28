import type { CSSProperties } from 'react';
import { typeVisual } from '../model/typeVisuals';
import { useTypeCatalog } from '../useTypeCatalog';
import styles from './WorkItemTypeIcon.module.css';

interface Props {
  type: string;
  /** Square size in px. */
  size?: number;
}

/** A coloured tile with the glyph of the work item type; the type name is the accessible label. */
export function WorkItemTypeIcon({ type, size = 24 }: Props) {
  const catalog = useTypeCatalog();
  const { Icon, color, onColor } = typeVisual(type, catalog.type(type));
  const style = {
    '--type-color': color,
    '--type-on': onColor,
    '--type-size': `${size}px`,
  } as CSSProperties;

  return (
    <span className={styles.icon} style={style} role="img" aria-label={type} title={type}>
      <Icon size={Math.round(size * 0.62)} strokeWidth={2.2} aria-hidden="true" />
    </span>
  );
}
