import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import styles from './FullScreenLayer.module.css';

interface FullScreenLayerProps {
  /** Accessible name of the dialog. */
  label: string;
  onClose: () => void;
  header: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** The scrolling region, so the owner can scroll a thread into view. */
  bodyRef?: Ref<HTMLDivElement>;
}

/**
 * A page-sized layer over the app (including the tab bar) for content that needs the full phone width,
 * such as a code diff. It locks page scroll, closes on Esc and hands focus back when it goes away.
 */
export function FullScreenLayer({
  label,
  onClose,
  header,
  footer,
  children,
  bodyRef,
}: FullScreenLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    layerRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      // A sheet opened above the layer handles its own Esc; leave the layer alone then.
      if (
        event.key === 'Escape' &&
        !document.querySelector('[role="dialog"][aria-modal="true"]:not([data-layer])')
      ) {
        closeRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  return createPortal(
    <div
      ref={layerRef}
      className={styles.layer}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      data-layer
      tabIndex={-1}
    >
      <div className={styles.header}>{header}</div>
      <div ref={bodyRef} className={styles.body}>
        {children}
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>,
    document.body,
  );
}
