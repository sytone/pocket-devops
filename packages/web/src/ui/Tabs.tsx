import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Tabs.module.css';

export interface TabOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Small number shown after the label. */
  count?: number;
}

interface TabsProps<T extends string> {
  options: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Underlined, horizontally scrollable tabs for the sections of a detail screen. */
export function Tabs<T extends string>({ options, value, onChange, label }: TabsProps<T>) {
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [value]);

  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            ref={active ? activeRef : undefined}
            type="button"
            role="tab"
            aria-selected={active}
            className={cx(styles.tab, active && styles.tabActive)}
            onClick={() => onChange(option.value)}
          >
            {option.label}
            {option.count !== undefined && option.count > 0 && (
              <span className={styles.tabCount}>{option.count > 99 ? '99+' : option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  options: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Equal-width switch between a few mutually exclusive views. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: SegmentedProps<T>) {
  return (
    <div className={styles.segmented} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            className={cx(styles.segment, active && styles.segmentActive)}
            onClick={() => onChange(option.value)}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={styles.segmentCount}>{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface ChipOption<T extends string> {
  value: T;
  label: ReactNode;
}

interface ChipRowProps<T extends string> {
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Single-select filter chips in a scrollable row. */
export function ChipRow<T extends string>({ options, value, onChange, label }: ChipRowProps<T>) {
  return (
    <div className={styles.chips} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            className={cx(styles.chip, active && styles.chipActive)}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** A chip that opens a picker; shows the current value. */
export function FilterChip({
  label,
  value,
  onClick,
  active,
}: {
  label: string;
  value?: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={cx(styles.chip, (active ?? Boolean(value)) && styles.chipActive)}
      onClick={onClick}
    >
      {value ? <span className="truncate">{value}</span> : label}
    </button>
  );
}
