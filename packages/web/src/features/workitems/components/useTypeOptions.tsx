import { useMemo } from 'react';
import type { PickerOption } from '@/ui';
import { useWorkItemTypes } from '../api';
import { WorkItemTypeIcon } from './WorkItemTypeIcon';

/** Picker options for the project's work item types, each with its coloured icon. Disabled types are left out. */
export function useTypeOptions(): { options: PickerOption<string>[]; loading: boolean } {
  const { data, isPending } = useWorkItemTypes();
  const options = useMemo(
    () =>
      (data ?? [])
        .filter((type) => !type.isDisabled)
        .map((type) => ({
          value: type.name,
          label: type.name,
          leading: <WorkItemTypeIcon type={type.name} size={28} />,
        })),
    [data],
  );
  return { options, loading: isPending };
}
