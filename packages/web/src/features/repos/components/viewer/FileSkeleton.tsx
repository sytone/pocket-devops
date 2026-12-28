import { Skeleton } from '@/ui';
import styles from './FileSkeleton.module.css';

const WIDTHS = [42, 68, 55, 80, 36, 72, 60, 48, 76, 52, 64, 30];

/** Code-shaped placeholder shown while a file loads. */
export function FileSkeleton() {
  return (
    <div className={styles.root} role="status" aria-label="Loading file">
      <div className={styles.facts}>
        <Skeleton width={150} height={12} />
      </div>
      <div className={styles.code}>
        {WIDTHS.map((width, index) => (
          <Skeleton key={index} width={`${width}%`} height={12} />
        ))}
      </div>
    </div>
  );
}
