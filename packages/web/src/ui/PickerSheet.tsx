import { Check } from 'lucide-react';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Sheet } from './Sheet';
import { SearchField } from './Fields';
import styles from './PickerSheet.module.css';

export interface PickerOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  leading?: ReactNode;
  /** React key when the same value appears more than once (e.g. a person in a list and in a tree). */
  key?: string;
  /** Heading shown above the first option of each group. */
  group?: string;
  /** Nesting level for tree rows. */
  indent?: number;
  /** Control beside the option (e.g. expand/collapse), kept outside the option button. */
  trailing?: ReactNode;
  /** Shown but cannot be chosen. */
  disabled?: boolean;
}

interface PickerSheetProps<T extends string> {
  open: boolean;
  title: string;
  options: readonly PickerOption<T>[];
  value?: T;
  onSelect: (value: T) => void;
  onClose: () => void;
  /** Show a filter box (worth it above ~8 options). */
  searchable?: boolean;
  /** Server-side search: when provided the sheet does not filter locally. */
  onSearch?: (query: string) => void;
  loading?: boolean;
  emptyText?: string;
  /** Row shown first that clears the selection, e.g. "Unassigned". */
  clearLabel?: string;
  onClear?: () => void;
  /** Force a full-height sheet (or a compact one); by default searchable lists over 8 options are tall. */
  tall?: boolean;
  /** Shown below the options, e.g. the state of a slower source. */
  footer?: ReactNode;
}

/** Single-choice list in a bottom sheet. Selecting an option closes it. */
export function PickerSheet<T extends string>(props: PickerSheetProps<T>) {
  const { open, onClose, title, searchable, options, tall } = props;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      tall={tall ?? (Boolean(searchable) && options.length > 8)}
    >
      <PickerBody {...props} />
    </Sheet>
  );
}

// Separate component so the filter text resets every time the sheet opens.
function PickerBody<T extends string>({
  title,
  options,
  value,
  onSelect,
  onClose,
  searchable,
  onSearch,
  loading,
  emptyText = 'Nothing matches.',
  clearLabel,
  onClear,
  footer,
}: PickerSheetProps<T>) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => {
    if (onSearch || !query.trim()) return options;
    const needle = query.trim().toLowerCase();
    return options.filter((option) =>
      `${option.label} ${option.description ?? ''}`.toLowerCase().includes(needle),
    );
  }, [options, query, onSearch]);

  return (
    <>
      {searchable && (
        <SearchField
          value={query}
          onChange={(next) => {
            setQuery(next);
            onSearch?.(next);
          }}
          placeholder="Filter"
          debounceMs={onSearch ? 300 : 0}
        />
      )}
      <div className={styles.list} role="listbox" aria-label={title}>
        {clearLabel && onClear && (
          <button
            type="button"
            role="option"
            aria-selected={value === undefined}
            className={cx(styles.option, value === undefined && styles.selected)}
            onClick={() => {
              onClear();
              onClose();
            }}
          >
            <span className={styles.label}>{clearLabel}</span>
            {value === undefined && <Check size={18} aria-hidden />}
          </button>
        )}
        {visible.map((option, index) => {
          const selected = option.value === value;
          const heading =
            option.group && option.group !== visible[index - 1]?.group ? option.group : undefined;
          const button = (
            <button
              key={option.key ?? option.value}
              type="button"
              role="option"
              aria-selected={selected}
              aria-disabled={option.disabled || undefined}
              disabled={option.disabled}
              className={cx(styles.option, selected && styles.selected)}
              style={
                option.indent
                  ? { paddingInlineStart: `calc(var(--s-2) + ${option.indent} * var(--s-5))` }
                  : undefined
              }
              onClick={() => {
                onSelect(option.value);
                onClose();
              }}
            >
              {option.leading}
              <span className={styles.text}>
                <span className={styles.label}>{option.label}</span>
                {option.description && (
                  <span className={styles.description}>{option.description}</span>
                )}
              </span>
              {selected && <Check size={18} aria-hidden />}
            </button>
          );
          if (!heading && !option.trailing) return button;
          return (
            <Fragment key={option.key ?? option.value}>
              {heading && (
                <p className={styles.group} role="presentation">
                  {heading}
                </p>
              )}
              {option.trailing ? (
                <div className={styles.row}>
                  {button}
                  {option.trailing}
                </div>
              ) : (
                button
              )}
            </Fragment>
          );
        })}
        {visible.length === 0 && !loading && <p className={styles.empty}>{emptyText}</p>}
        {loading && <p className={styles.empty}>Loading…</p>}
        {footer}
      </div>
    </>
  );
}
