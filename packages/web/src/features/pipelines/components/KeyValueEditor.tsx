import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton } from '@/ui';
import { newRow, type KeyValueRow } from '../model/queue';
import styles from './KeyValueEditor.module.css';

interface KeyValueEditorProps {
  title: string;
  hint: string;
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  errors: ReadonlyMap<string, string>;
  addLabel: string;
  namePlaceholder: string;
}

/** Editable name/value pairs. Stacked inputs keep both fields comfortably wide on a phone. */
export function KeyValueEditor({
  title,
  hint,
  rows,
  onChange,
  errors,
  addLabel,
  namePlaceholder,
}: KeyValueEditorProps) {
  const patch = (id: string, change: Partial<KeyValueRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  return (
    <fieldset className={styles.root}>
      <legend className={styles.title}>{title}</legend>
      <p className={styles.hint}>{hint}</p>

      {rows.map((row, index) => {
        const error = errors.get(row.id);
        return (
          <div key={row.id} className={styles.row}>
            <div className={styles.inputs}>
              <input
                className={styles.input}
                aria-label={`${title} ${index + 1} name`}
                aria-invalid={Boolean(error) || undefined}
                placeholder={namePlaceholder}
                value={row.key}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => patch(row.id, { key: event.target.value })}
              />
              <input
                className={styles.input}
                aria-label={`${title} ${index + 1} value`}
                aria-invalid={Boolean(error) || undefined}
                placeholder="Value"
                value={row.value}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => patch(row.id, { value: event.target.value })}
              />
              {error && (
                <p className={styles.error} role="alert">
                  {error}
                </p>
              )}
            </div>
            <IconButton
              label={`Remove ${title.toLowerCase()} ${index + 1}`}
              tone="danger"
              onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
            >
              <Trash2 size={18} />
            </IconButton>
          </div>
        );
      })}

      <Button
        variant="ghost"
        size="sm"
        icon={<Plus size={16} />}
        onClick={() => onChange([...rows, newRow()])}
      >
        {addLabel}
      </Button>
    </fieldset>
  );
}
