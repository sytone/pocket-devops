import { useState } from 'react';
import type { IdentityRef } from '@pocket/shared';
import { hueFromString, initials } from '@/lib/format';
import { cx } from '@/lib/cx';
import styles from './Avatar.module.css';

type Person = Pick<IdentityRef, 'displayName' | 'imageUrl'>;

interface AvatarProps {
  person: Person;
  size?: 20 | 24 | 32 | 40 | 56;
  className?: string;
}

/** Photo when the server could proxy one, otherwise stable-coloured initials. */
export function Avatar({ person, size = 32, className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = person.imageUrl && !failed;
  const hue = hueFromString(person.displayName);

  return (
    <span
      className={cx(styles.avatar, className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.38)),
        background: showImage ? undefined : `hsl(${hue} 48% 38%)`,
      }}
      title={person.displayName}
      role="img"
      aria-label={person.displayName}
    >
      {showImage ? (
        <img
          src={person.imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        initials(person.displayName)
      )}
    </span>
  );
}

interface AvatarStackProps {
  people: readonly Person[];
  max?: number;
  size?: 20 | 24 | 32;
}

export function AvatarStack({ people, max = 3, size = 24 }: AvatarStackProps) {
  if (people.length === 0) return null;
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span className={styles.stack}>
      {shown.map((person, index) => (
        <Avatar
          key={`${person.displayName}-${index}`}
          person={person}
          size={size}
          className={styles.stacked}
        />
      ))}
      {extra > 0 && (
        <span
          className={cx(styles.avatar, styles.stacked, styles.more)}
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}
