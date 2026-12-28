import { Plus, X } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { Button, TextField } from '@/ui';
import { useTagSuggestions } from '../api';
import { addTags, parseTagInput, removeTag, unusedSuggestions } from '../model/tags';
import styles from './TagPicker.module.css';
import type { TagDraft } from './useTagDraft';
import { useDebouncedValue } from './useDebouncedValue';

interface Props {
  draft: TagDraft;
  disabled?: boolean;
}

/** Chosen tags (removable), a typed entry and suggestions from the project. Shared by the tag editor and the create form. */
export function TagPicker({ draft, disabled }: Props) {
  const { tags, setTags, text, setText } = draft;
  const query = useDebouncedValue(text.trim(), 250);
  const suggestions = useTagSuggestions(query);
  const options = unusedSuggestions(suggestions.data, tags);
  const canAdd = parseTagInput(text).length > 0;

  const commit = () => {
    if (!canAdd) return;
    setTags(addTags(tags, text));
    setText('');
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    commit();
  };

  return (
    <div className={styles.picker}>
      <div className={styles.entry}>
        <TextField
          label="Add a tag"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Type a tag"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="enter"
          disabled={disabled}
        />
        <Button
          variant="secondary"
          icon={<Plus size={18} aria-hidden />}
          onClick={commit}
          disabled={disabled || !canAdd}
        >
          Add
        </Button>
      </div>

      {tags.length > 0 ? (
        <ul className={styles.list} aria-label="Tags on this item">
          {tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                className={styles.chip}
                disabled={disabled}
                aria-label={`Remove tag ${tag}`}
                onClick={() => setTags(removeTag(tags, tag))}
              >
                <span className={styles.chipText}>{tag}</span>
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.none}>No tags yet.</p>
      )}

      {options.length > 0 && (
        <div>
          <p className={styles.heading}>{query ? 'Matching tags' : 'Suggestions'}</p>
          <ul className={styles.list}>
            {options.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  className={styles.suggestion}
                  disabled={disabled}
                  aria-label={`Add tag ${tag}`}
                  onClick={() => setTags(addTags(tags, tag))}
                >
                  <Plus size={14} aria-hidden />
                  <span className={styles.chipText}>{tag}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
