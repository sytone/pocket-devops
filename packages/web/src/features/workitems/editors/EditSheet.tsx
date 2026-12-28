import { useId, type FormEvent, type ReactNode } from 'react';
import { Button, Sheet } from '@/ui';

interface Props {
  title: string;
  onClose: () => void;
  /** Runs when the form is submitted; the sheet stays open until the caller closes it. */
  onSubmit: () => void | Promise<void>;
  saving?: boolean;
  /** Disables Save, e.g. while the text is invalid. */
  canSave?: boolean;
  saveLabel?: string;
  tall?: boolean;
  children: ReactNode;
}

/** The bottom sheet every text-like editor shares: a form with Cancel and Save pinned underneath. */
export function EditSheet({
  title,
  onClose,
  onSubmit,
  saving = false,
  canSave = true,
  saveLabel = 'Save',
  tall,
  children,
}: Props) {
  const formId = useId();
  const close = () => {
    if (!saving) onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!saving && canSave) void onSubmit();
  };

  return (
    <Sheet
      open
      onClose={close}
      title={title}
      tall={tall}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={saving}
            disabled={!canSave}
            block
          >
            {saveLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        {children}
      </form>
    </Sheet>
  );
}
