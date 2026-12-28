import { LoaderCircle, ArrowDown } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import styles from './PullToRefresh.module.css';

const THRESHOLD = 72;
const MAX_PULL = 110;

interface PullToRefreshProps {
  onRefresh: () => Promise<unknown> | void;
  children: ReactNode;
}

/** Touch pull-down at the top of the page; the browser's own pull-to-refresh is disabled in base.css. */
export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const [distance, setDistance] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const pulling = useRef(false);
  const latest = useRef(0);

  const finish = useCallback(async () => {
    setRefreshing(true);
    setDistance(THRESHOLD * 0.7);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
      setDistance(0);
    }
  }, [onRefresh]);

  useEffect(() => {
    const onStart = (event: TouchEvent) => {
      // A sheet's own swipe-to-dismiss must not also start a refresh behind it.
      if (
        window.scrollY > 0 ||
        refreshing ||
        (event.target as Element | null)?.closest?.('[role="dialog"]')
      )
        return;
      startY.current = event.touches[0]?.clientY ?? null;
      pulling.current = false;
    };
    const onMove = (event: TouchEvent) => {
      if (startY.current === null) return;
      const delta = (event.touches[0]?.clientY ?? 0) - startY.current;
      if (delta <= 0 || window.scrollY > 0) {
        if (pulling.current) setDistance(0);
        pulling.current = false;
        setDragging(false);
        return;
      }
      pulling.current = true;
      setDragging(true);
      // Rubber-band: the further you pull, the more it resists.
      latest.current = Math.min(MAX_PULL, delta * 0.5);
      setDistance(latest.current);
    };
    const onEnd = () => {
      const shouldRefresh = pulling.current && latest.current >= THRESHOLD;
      startY.current = null;
      pulling.current = false;
      setDragging(false);
      if (shouldRefresh) void finish();
      else setDistance(0);
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [finish, refreshing]);

  const ready = distance >= THRESHOLD;
  return (
    <div>
      <div
        className={styles.indicator}
        data-dragging={dragging || undefined}
        style={{ height: distance, opacity: Math.min(1, distance / 40) }}
        aria-hidden={distance === 0}
      >
        {refreshing ? (
          <LoaderCircle className={styles.spin} size={22} />
        ) : (
          <ArrowDown size={20} className={ready ? styles.ready : undefined} />
        )}
      </div>
      {children}
    </div>
  );
}
