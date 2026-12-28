import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router';
import { MAX_PR_DESCRIPTION_LENGTH, type PullRequestDetail } from '@pocket/shared';
import { Button, Markdown, Sheet, TextAreaField } from '@/ui';
import { editDescription } from '../model/description';
import { describeError, useUpdateDescription } from '../mutations';
import styles from './OverviewTab.module.css';

export function DescriptionAction({ pr }: { pr: PullRequestDetail }) {
  const [open, setOpen] = useState(false);
  const hasDescription = Boolean(pr.description?.trim());
  const label = hasDescription ? 'Edit' : 'Add';
  const Icon = hasDescription ? Pencil : Plus;
  return (
    <>
      {pr.status === 'active' && (
        <Button
          variant="ghost"
          icon={<Icon size={16} aria-hidden />}
          aria-label={`${label} description`}
          onClick={() => setOpen(true)}
        >
          {label}
        </Button>
      )}
      {open && <DescriptionSheet pr={pr} onClose={() => setOpen(false)} />}
    </>
  );
}

function DescriptionSheet({ pr, onClose }: { pr: PullRequestDetail; onClose: () => void }) {
  const current = pr.description ?? '';
  const [original] = useState(current);
  const [draft, setDraft] = useState(original);
  const [discard, setDiscard] = useState(false);
  const [preview, setPreview] = useState(false);
  // Lock immediately: mutation observers can notify after a second tap.
  const [saving, setSaving] = useState(false);
  const update = useUpdateDescription(pr.id);
  const dirty = draft !== original;
  const overLimit = draft.length > MAX_PR_DESCRIPTION_LENGTH;
  const count = `${draft.length} / ${MAX_PR_DESCRIPTION_LENGTH} characters`;
  const conflict =
    pr.status !== 'active'
      ? 'This pull request is no longer active. Copy your draft before closing.'
      : current !== original
        ? 'The description changed. Copy your draft and reopen the editor to review the latest version.'
        : undefined;
  const canSave = dirty && !saving && !overLimit && !conflict;
  const blocker = useBlocker(dirty || saving);
  const confirming = !saving && (discard || blocker.state === 'blocked');

  useBeforeUnload((event) => {
    if (dirty || saving) event.preventDefault();
  });

  function close() {
    if (saving) return;
    if (confirming) {
      blocker.reset?.();
      setDiscard(false);
    } else if (dirty) setDiscard(true);
    else onClose();
  }

  function save() {
    if (!canSave) return;
    setSaving(true);
    update.mutate(
      { description: draft, expectedDescription: original },
      { onSuccess: onClose, onError: () => setSaving(false) },
    );
  }

  return (
    <Sheet
      open
      title={confirming ? 'Discard changes?' : `${original.trim() ? 'Edit' : 'Add'} description`}
      onClose={close}
      footer={
        confirming ? (
          <>
            <Button onClick={close}>Keep editing</Button>
            <Button variant="danger" onClick={blocker.proceed ?? onClose}>
              Discard
            </Button>
          </>
        ) : (
          <>
            <Button onClick={close} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={save} loading={saving} disabled={!canSave}>
              Save
            </Button>
          </>
        )
      }
    >
      {!saving && (conflict || update.isError) && (
        <p className={styles.failure} role="alert">
          {conflict ?? describeError(update.error)}
        </p>
      )}
      <TextAreaField
        label="Description (Markdown)"
        rows={9}
        value={draft.replace(/\r\n?/g, '\n')}
        readOnly={saving || confirming}
        onChange={(event) => setDraft(editDescription(draft, event.target.value, original))}
        hint={count}
        error={overLimit ? `${count}. Shorten the description to save.` : undefined}
        aria-invalid={overLimit}
      />
      {!overLimit && draft.trim() && (
        <details
          className={styles.preview}
          open={preview}
          onToggle={(event) => setPreview(event.currentTarget.open)}
        >
          <summary>Preview</summary>
          {preview && <Markdown source={draft} />}
        </details>
      )}
    </Sheet>
  );
}
