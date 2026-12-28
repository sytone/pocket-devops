import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ErrorState, Group, ListRow, ListSkeleton, Section } from '@/ui';
import styles from './PreviewSection.module.css';

interface ListLike<T> {
  items: T[];
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

interface PreviewSectionProps<T> {
  title: string;
  /** Where "See all" goes. */
  to: string;
  list: ListLike<T>;
  limit: number;
  renderRow: (item: T) => ReactNode;
  getKey: (item: T) => string | number;
  /** Shown when the list is empty, phrased as good news where it is. */
  emptyText: string;
}

/** A titled, capped preview of one list with its own loading, error and empty states. */
export function PreviewSection<T>({
  title,
  to,
  list,
  limit,
  renderRow,
  getKey,
  emptyText,
}: PreviewSectionProps<T>) {
  const items = list.items.slice(0, limit);

  let body: ReactNode;
  if (list.isPending) body = <ListSkeleton rows={Math.min(limit, 3)} />;
  else if (list.isError && items.length === 0)
    body = <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  else if (items.length === 0) {
    body = (
      <Group>
        <ListRow plain title={emptyText} />
      </Group>
    );
  } else {
    body = (
      <Group>
        {items.map((item) => (
          <div key={getKey(item)}>{renderRow(item)}</div>
        ))}
      </Group>
    );
  }

  return (
    <Section
      title={title}
      action={
        <Link to={to} className={styles.seeAll}>
          See all
        </Link>
      }
    >
      {body}
    </Section>
  );
}
