import { GitBranch } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PickerSheet, type PickerOption } from '@/ui';
import { useBranches } from '../api';

interface BranchPickerSheetProps {
  open: boolean;
  onClose: () => void;
  pipelineId: number | undefined;
  value?: string;
  onSelect: (branch: string) => void;
  /** Adds a first row that clears the choice ("All branches", "Default branch"). */
  clearLabel?: string;
  onClear?: () => void;
}

/** Branches of one pipeline's repository, searched on the server. The default branch always comes first. */
export function BranchPickerSheet(props: BranchPickerSheetProps) {
  // Mounted only while open so each opening starts with an empty search and no request while closed.
  return props.open ? <OpenBranchPicker {...props} /> : null;
}

function OpenBranchPicker({
  open,
  onClose,
  pipelineId,
  value,
  onSelect,
  clearLabel,
  onClear,
}: BranchPickerSheetProps) {
  const [q, setQ] = useState('');
  const branches = useBranches(pipelineId, q.trim());

  const options = useMemo<PickerOption<string>[]>(() => {
    const needle = q.trim().toLowerCase();
    return (branches.data ?? [])
      .filter((b) => !needle || b.name.toLowerCase().includes(needle))
      .map((b) => ({
        value: b.name,
        label: b.name,
        description: b.isDefault ? 'Default branch' : undefined,
        leading: <GitBranch size={18} aria-hidden />,
      }));
  }, [branches.data, q]);

  return (
    <PickerSheet
      open={open}
      title="Choose a branch"
      options={options}
      value={value}
      onSelect={onSelect}
      onClose={onClose}
      searchable
      onSearch={setQ}
      loading={branches.isPending && pipelineId !== undefined}
      emptyText={branches.isError ? 'Branches could not be loaded.' : 'No branch matches.'}
      clearLabel={clearLabel}
      onClear={onClear}
    />
  );
}
