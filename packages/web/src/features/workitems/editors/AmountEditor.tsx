import { useState } from 'react';
import { TextField } from '@/ui';
import { effortLabel } from '../model/capabilities';
import { parseAmount, validateAmount } from '../model/validation';
import { EditSheet } from './EditSheet';
import type { EditorProps } from './types';
import { useFocusOnOpen } from './useFocusOnOpen';

interface Props extends EditorProps {
  kind: 'effort' | 'remaining';
}

/** Edits a number such as story points or remaining hours. */
export function AmountEditor({ item, saver, onClose, kind }: Props) {
  const isEffort = kind === 'effort';
  const label = isEffort ? effortLabel(item.type) : 'Remaining work';
  const current = isEffort ? item.effort : item.remainingWork;
  const [text, setText] = useState(current === undefined ? '' : String(current));
  const [touched, setTouched] = useState(false);
  const focusRef = useFocusOnOpen(true);
  const error = validateAmount(text, label);

  const submit = async () => {
    setTouched(true);
    if (error) return;
    const amount = parseAmount(text);
    if (await saver.save(isEffort ? { effort: amount } : { remainingWork: amount })) onClose();
  };

  return (
    <EditSheet
      title={`Edit ${label.toLowerCase()}`}
      onClose={onClose}
      onSubmit={submit}
      saving={saver.saving}
      canSave={!touched || !error}
    >
      <div ref={focusRef}>
        <TextField
          label={isEffort ? label : 'Remaining work (hours)'}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => setTouched(true)}
          error={touched ? error : undefined}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="0"
          disabled={saver.saving}
        />
      </div>
    </EditSheet>
  );
}
