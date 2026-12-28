import { useEffect, useState } from 'react';
import { formatDateTime, timeAgo } from '@/lib/format';

/** Ticks every 30 s so "3m ago" does not go stale on a screen that stays open. */
function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Relative time with the exact timestamp available on long-press / hover. */
export function RelativeTime({ value }: { value?: string }) {
  const now = useNow();
  if (!value) return null;
  return (
    <time dateTime={value} title={formatDateTime(value)}>
      {timeAgo(value, now)}
    </time>
  );
}
