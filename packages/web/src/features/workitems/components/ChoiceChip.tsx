import { useState } from 'react';
import { FilterChip, PickerSheet, type PickerOption } from '@/ui';

interface Props<T extends string> {
  /** Names the filter in the chip ("State: Open") and the sheet's title. */
  title: string;
  options: readonly PickerOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  /** Adds a first row that clears the choice; the chip then reads just `title`. */
  clearLabel?: string;
  onClear?: () => void;
  searchable?: boolean;
  loading?: boolean;
  /** Highlight the chip even when the value is the default one. */
  active?: boolean;
  emptyText?: string;
}

/** A filter chip that opens a single-choice bottom sheet. */
export function ChoiceChip<T extends string>({
  title,
  options,
  value,
  onChange,
  clearLabel,
  onClear,
  searchable,
  loading,
  active,
  emptyText,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <>
      <FilterChip
        label={title}
        value={selected ? `${title}: ${selected.label}` : undefined}
        active={active ?? Boolean(selected)}
        onClick={() => setOpen(true)}
      />
      <PickerSheet
        open={open}
        title={title}
        options={options}
        value={selected?.value}
        onSelect={onChange}
        onClose={() => setOpen(false)}
        searchable={searchable}
        loading={loading}
        clearLabel={clearLabel}
        onClear={onClear}
        emptyText={emptyText}
      />
    </>
  );
}
