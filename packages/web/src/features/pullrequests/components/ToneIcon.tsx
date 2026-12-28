import type { LucideIcon } from 'lucide-react';
import type { Tone } from '@pocket/shared';
import { cx } from '@/lib/cx';
import tones from './tone.module.css';
import styles from './ToneIcon.module.css';

interface ToneIconProps {
  icon: LucideIcon;
  tone: Tone;
  size?: number;
  /** Gentle pulse for work in progress. */
  pulse?: boolean;
}

/** A decorative status glyph in its tone colour. Always sits next to text that says the same thing. */
export function ToneIcon({ icon: Icon, tone, size = 20, pulse }: ToneIconProps) {
  return (
    <span className={cx(styles.icon, tones[tone], pulse && styles.pulse)} aria-hidden>
      <Icon size={size} />
    </span>
  );
}
