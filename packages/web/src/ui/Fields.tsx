import { Search, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cx } from '@/lib/cx';
import styles from './Fields.module.css';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Delay before `onChange` fires while typing. */
  debounceMs?: number;
  autoFocus?: boolean;
  label?: string;
}

/**
 * Search box that owns its draft text and reports changes after a short pause, so list queries
 * do not fire on every keystroke. Pressing the keyboard's search key reports immediately.
 */
export function SearchField({
  value,
  onChange,
  placeholder = 'Search',
  debounceMs = 350,
  autoFocus,
  label,
}: SearchFieldProps) {
  const [draft, setDraft] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastEmitted = useRef(value);

  // Adopt outside changes (e.g. "clear filters") but ignore the echo of what we just reported.
  useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      setDraft(value);
    }
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const emit = (next: string) => {
    lastEmitted.current = next;
    onChange(next);
  };

  const push = (next: string, immediate = false) => {
    setDraft(next);
    clearTimeout(timer.current);
    if (immediate) emit(next);
    else timer.current = setTimeout(() => emit(next), debounceMs);
  };

  return (
    <form
      className={styles.search}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        push(draft.trim(), true);
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <Search size={18} className={styles.searchIcon} aria-hidden />
      <input
        className={styles.searchInput}
        type="search"
        enterKeyHint="search"
        inputMode="search"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        value={draft}
        onChange={(event) => push(event.target.value)}
      />
      {draft && (
        <button
          type="button"
          className={styles.clear}
          aria-label="Clear search"
          onClick={() => push('', true)}
        >
          <X size={16} />
        </button>
      )}
    </form>
  );
}

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string) => ReactNode;
}

function FieldShell({ label, hint, error, children }: FieldShellProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        hint && <p className={styles.hint}>{hint}</p>
      )}
    </div>
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string;
  hint?: string;
  error?: string;
};

export function TextField({ label, hint, error, className, ...rest }: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(id) => (
        <input id={id} className={cx(styles.input, error && styles.invalid, className)} {...rest} />
      )}
    </FieldShell>
  );
}

type TextAreaFieldProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string;
  hint?: string;
  error?: string;
};

export function TextAreaField({
  label,
  hint,
  error,
  className,
  rows = 4,
  ...rest
}: TextAreaFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(id) => (
        <textarea
          id={id}
          rows={rows}
          className={cx(styles.input, styles.textarea, error && styles.invalid, className)}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string;
  hint?: string;
  error?: string;
};

export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...rest
}: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(id) => (
        <select
          id={id}
          className={cx(styles.input, styles.select, error && styles.invalid, className)}
          {...rest}
        >
          {children}
        </select>
      )}
    </FieldShell>
  );
}

interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Toggle({ label, description, checked, onChange, disabled }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={styles.toggle}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.toggleText}>
        <span className={styles.toggleLabel}>{label}</span>
        {description && <span className={styles.hint}>{description}</span>}
      </span>
      <span className={cx(styles.track, checked && styles.trackOn)}>
        <span className={styles.thumb} />
      </span>
    </button>
  );
}
