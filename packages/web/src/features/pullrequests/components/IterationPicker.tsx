import { useState } from 'react';
import type { PullRequestIteration } from '@pocket/shared';
import { FilterChip, PickerSheet, type PickerOption } from '@/ui';
import { timeAgo } from '@/lib/format';

interface IterationPickerProps {
  iterations: readonly PullRequestIteration[];
  /** Selected iteration; undefined means all changes (the latest state against the target branch). */
  value: number | undefined;
  onChange: (iteration: number | undefined) => void;
}

const ALL = 'all';

export function iterationOptions(
  iterations: readonly PullRequestIteration[],
): PickerOption<string>[] {
  const newestFirst = [...iterations].sort((a, b) => b.id - a.id);
  return [
    {
      value: ALL,
      label: 'All changes',
      description: 'The pull request as it is now, against the target branch',
    },
    ...newestFirst.map((iteration) => ({
      value: String(iteration.id),
      label: `Iteration ${iteration.id}`,
      description: [iteration.description, timeAgo(iteration.createdDate)]
        .filter(Boolean)
        .join(' · '),
    })),
  ];
}

/** Chip that lets the reviewer look at the pull request as of an earlier push. Hidden for single-iteration PRs. */
export function IterationPicker({ iterations, value, onChange }: IterationPickerProps) {
  const [open, setOpen] = useState(false);
  if (iterations.length < 2) return null;
  return (
    <>
      <FilterChip
        label="All changes"
        value={value === undefined ? undefined : `Iteration ${value}`}
        active={value !== undefined}
        onClick={() => setOpen(true)}
      />
      <PickerSheet
        open={open}
        title="Show changes from"
        options={iterationOptions(iterations)}
        value={value === undefined ? ALL : String(value)}
        onSelect={(next) => onChange(next === ALL ? undefined : Number(next))}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
