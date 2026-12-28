import { useMemo, useState } from 'react';
import { FilterChip, PickerSheet, type PickerOption } from '@/ui';
import { useRepoFilterOptions } from '../api';

interface RepoFilterProps {
  /** Repository name (what the URL and the gateway filter on). */
  value: string | undefined;
  onChange: (repo: string | undefined) => void;
}

/** A chip that shows the chosen repository and opens a searchable list of all of them. */
export function RepoFilter({ value, onChange }: RepoFilterProps) {
  const [open, setOpen] = useState(false);
  const repos = useRepoFilterOptions(open);

  const options = useMemo<PickerOption<string>[]>(
    () =>
      (repos.data ?? [])
        .filter((repo) => !repo.isDisabled)
        .map((repo) => ({ value: repo.name, label: repo.name }))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
    [repos.data],
  );

  return (
    <>
      <FilterChip label="All repositories" value={value} onClick={() => setOpen(true)} />
      <PickerSheet
        open={open}
        title="Repository"
        options={options}
        value={value}
        searchable
        loading={repos.isPending && open}
        emptyText={repos.isError ? 'Could not load repositories.' : 'No repository matches.'}
        clearLabel="All repositories"
        onClear={() => onChange(undefined)}
        onSelect={(repo) => onChange(repo)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
