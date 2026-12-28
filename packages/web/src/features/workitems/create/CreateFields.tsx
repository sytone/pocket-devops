import { Flag, Layers, Repeat, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Avatar, Group, PickerSheet } from '@/ui';
import { useAreaTree, useIterationTree, useWorkItemTypes } from '../api';
import { AssigneePicker } from '../editors/AssigneeEditor';
import { TreePickerSheet } from '../editors/TreePickerSheet';
import { WorkItemTypeIcon } from '../components/WorkItemTypeIcon';
import { shortPath } from '../model/classification';
import { PRIORITY_LABELS, PRIORITY_OPTIONS } from '../model/validation';
import type { CreateForm } from './useCreateForm';
import { FormRow } from './FormRow';

type Open = 'type' | 'assignee' | 'priority' | 'iteration' | 'area';

/** The tappable property rows of the create form and the pickers they open. */
export function CreateFields({ form }: { form: CreateForm }) {
  const { draft, patch, assignee, iterationPath } = form;
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const types = useWorkItemTypes();
  const areas = useAreaTree(open === 'area');
  const iterations = useIterationTree(open === 'iteration');

  const typeOptions = (types.data ?? [])
    .filter((type) => !type.isDisabled)
    .map((type) => ({
      value: type.name,
      label: type.name,
      leading: <WorkItemTypeIcon type={type.name} size={28} />,
    }));

  return (
    <>
      <Group>
        <FormRow
          label="Type"
          value={draft.type}
          leading={<WorkItemTypeIcon type={draft.type} size={28} />}
          onClick={() => setOpen('type')}
        />
        <FormRow
          label="Assigned to"
          value={assignee?.displayName}
          placeholder="Unassigned"
          leading={
            assignee ? <Avatar person={assignee} size={24} /> : <UserRound size={20} aria-hidden />
          }
          onClick={() => setOpen('assignee')}
        />
        <FormRow
          label="Priority"
          value={
            draft.priority === undefined
              ? undefined
              : `${draft.priority} · ${PRIORITY_LABELS[draft.priority] ?? ''}`.trim()
          }
          leading={<Flag size={20} aria-hidden />}
          onClick={() => setOpen('priority')}
        />
        <FormRow
          label="Iteration"
          value={iterationPath ? shortPath(iterationPath) : undefined}
          placeholder="Project default"
          leading={<Repeat size={20} aria-hidden />}
          onClick={() => setOpen('iteration')}
        />
        <FormRow
          label="Area"
          value={draft.areaPath ? shortPath(draft.areaPath) : undefined}
          placeholder="Project default"
          leading={<Layers size={20} aria-hidden />}
          onClick={() => setOpen('area')}
        />
      </Group>

      <PickerSheet
        open={open === 'type'}
        title="Work item type"
        options={typeOptions}
        value={draft.type}
        onSelect={(type) => patch({ type })}
        onClose={close}
      />
      <AssigneePicker
        open={open === 'assignee'}
        value={assignee?.uniqueName}
        current={assignee}
        onSelect={(person) => patch({ assignee: person })}
        onClose={close}
      />
      <PickerSheet
        open={open === 'priority'}
        title="Priority"
        options={PRIORITY_OPTIONS}
        value={draft.priority === undefined ? undefined : String(draft.priority)}
        clearLabel="Not set"
        onSelect={(value) => patch({ priority: Number(value) })}
        onClear={() => patch({ priority: undefined })}
        onClose={close}
      />
      {open === 'iteration' && (
        <TreePickerSheet
          title="Iteration"
          root={iterations.data}
          loading={iterations.isPending}
          error={iterations.error}
          onRetry={() => void iterations.refetch()}
          value={iterationPath}
          onSelect={(path) => patch({ iterationPath: path })}
          onClose={close}
        />
      )}
      {open === 'area' && (
        <TreePickerSheet
          title="Area"
          root={areas.data}
          loading={areas.isPending}
          error={areas.error}
          onRetry={() => void areas.refetch()}
          value={draft.areaPath}
          onSelect={(path) => patch({ areaPath: path })}
          onClose={close}
        />
      )}
    </>
  );
}
