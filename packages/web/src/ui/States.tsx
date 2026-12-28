import { CircleAlert, WifiOff, Lock, SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { ApiError } from '@/api/client';
import { Button } from './Button';
import styles from './States.module.css';

/** Placeholder block that shimmers while content loads. */
export function Skeleton({
  width,
  height = 14,
  radius,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
}) {
  return (
    <span
      className={styles.skeleton}
      style={{ width: width ?? '100%', height, borderRadius: radius }}
      aria-hidden
    />
  );
}

/** Skeleton shaped like the standard list row, so layout does not jump when data arrives. */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className={styles.listSkeleton} role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={styles.skeletonRow}>
          <Skeleton width={32} height={32} radius="50%" />
          <div className={styles.skeletonLines}>
            <Skeleton width={`${70 - (index % 3) * 12}%`} height={15} />
            <Skeleton width={`${45 + (index % 4) * 8}%`} height={11} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <span className={styles.spinner} role="status" aria-label={label} />;
}

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className={styles.state}>
      <span className={styles.stateIcon}>{icon ?? <SearchX size={26} />}</span>
      <h3 className={styles.stateTitle}>{title}</h3>
      {description && <p className={styles.stateText}>{description}</p>}
      {action}
    </div>
  );
}

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}

/** Explains what went wrong and, when the server knows it, how to fix it. */
export function ErrorState({ error, onRetry, title }: ErrorStateProps) {
  const apiError = error instanceof ApiError ? error : undefined;
  const message =
    apiError?.message ?? (error instanceof Error ? error.message : 'Something went wrong.');
  const icon = apiError?.isNetwork ? (
    <WifiOff size={26} />
  ) : apiError?.isAuth ? (
    <Lock size={26} />
  ) : (
    <CircleAlert size={26} />
  );

  return (
    <div className={styles.state} role="alert">
      <span className={`${styles.stateIcon} ${styles.stateIconDanger}`}>{icon}</span>
      <h3 className={styles.stateTitle}>
        {title ?? (apiError?.isNetwork ? 'You are offline' : 'That did not work')}
      </h3>
      <p className={styles.stateText}>{message}</p>
      {apiError?.hint && <p className={styles.hint}>{apiError.hint}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
