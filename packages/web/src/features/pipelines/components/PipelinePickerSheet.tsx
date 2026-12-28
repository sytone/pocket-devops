import { Workflow } from 'lucide-react';
import { useMemo } from 'react';
import { PickerSheet, type PickerOption } from '@/ui';
import { usePipelines } from '../api';
import { blockedReason, folderLabel, queueStatusLabel } from '../model/pipelines';

interface PipelinePickerSheetProps {
  open: boolean;
  onClose: () => void;
  value?: number;
  onSelect: (id: number) => void;
  /** Adds an "All pipelines" row (filters). Leave out when a choice is required (queueing). */
  onClear?: () => void;
  /** Disabled pipelines cannot be run, so the queue flow hides them from the choices. */
  runnableOnly?: boolean;
}

/** Searchable list of every pipeline, grouped visually by folder in the description. */
export function PipelinePickerSheet({
  open,
  onClose,
  value,
  onSelect,
  onClear,
  runnableOnly,
}: PipelinePickerSheetProps) {
  const pipelines = usePipelines();

  const options = useMemo<PickerOption<string>[]>(
    () =>
      (pipelines.data ?? [])
        .filter((p) => !(runnableOnly && blockedReason(p)))
        .map((p) => {
          const status = queueStatusLabel(p.queueStatus);
          const folder = folderLabel(p.folder);
          return {
            value: String(p.id),
            label: p.name,
            description: [folder, status].filter(Boolean).join(' · ') || undefined,
            leading: <Workflow size={18} aria-hidden />,
          };
        }),
    [pipelines.data, runnableOnly],
  );

  return (
    <PickerSheet
      open={open}
      title="Choose a pipeline"
      options={options}
      value={value === undefined ? undefined : String(value)}
      onSelect={(id) => onSelect(Number(id))}
      onClose={onClose}
      searchable
      loading={pipelines.isPending}
      emptyText={pipelines.isError ? 'Pipelines could not be loaded.' : 'No pipeline matches.'}
      clearLabel={onClear ? 'All pipelines' : undefined}
      onClear={onClear}
    />
  );
}
