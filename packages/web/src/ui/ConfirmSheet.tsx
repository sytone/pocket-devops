import type { ReactNode } from 'react';
import { Button } from './Button';
import { Sheet } from './Sheet';

interface ConfirmSheetProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  /** Use for destructive or hard-to-undo actions. */
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** Label of the dismissing button; change it when "Cancel" would be ambiguous (e.g. cancelling a run). */
  dismissLabel?: string;
  children?: ReactNode;
}

/** Confirmation for consequential actions (complete, abandon, cancel, queue). */
export function ConfirmSheet({
  open,
  title,
  description,
  confirmLabel,
  danger,
  loading,
  onConfirm,
  onClose,
  dismissLabel = 'Cancel',
  children,
}: ConfirmSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {dismissLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description && <p>{description}</p>}
      {children}
    </Sheet>
  );
}
