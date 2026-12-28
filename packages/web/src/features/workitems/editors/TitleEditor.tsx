import { useState } from 'react';
import { TextField } from '@/ui';
import { TITLE_MAX, validateTitle } from '../model/validation';
import { EditSheet } from './EditSheet';
import type { EditorProps } from './types';
import { useFocusOnOpen } from './useFocusOnOpen';

export function TitleEditor({ item, saver, onClose }: EditorProps) {
  const [title, setTitle] = useState(item.title);
  const [touched, setTouched] = useState(false);
  const focusRef = useFocusOnOpen();
  const error = validateTitle(title);

  const submit = async () => {
    setTouched(true);
    if (error) return;
    if (await saver.save({ title })) onClose();
  };

  return (
    <EditSheet
      title="Edit title"
      onClose={onClose}
      onSubmit={submit}
      saving={saver.saving}
      canSave={!touched || !error}
    >
      <div ref={focusRef}>
        <TextField
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => setTouched(true)}
          error={touched ? error : undefined}
          hint={`${title.trim().length} / ${TITLE_MAX}`}
          autoComplete="off"
          enterKeyHint="done"
          disabled={saver.saving}
        />
      </div>
    </EditSheet>
  );
}
