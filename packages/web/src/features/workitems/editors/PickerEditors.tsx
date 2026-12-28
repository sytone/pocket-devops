import { useMemo } from 'react';
import { Dot, PickerSheet } from '@/ui';
import { toneForCategory } from '../model/catalog';
import { PRIORITY_OPTIONS, SEVERITIES } from '../model/validation';
import { useTypeCatalog } from '../useTypeCatalog';
import type { EditorProps } from './types';

/** Moves the item to another state of its type. Saves as soon as a state is tapped. */
export function StateEditor({ item, saver, onClose }: EditorProps) {
  const catalog = useTypeCatalog();
  const options = useMemo(() => {
    const states = catalog.statesOf(item.type).map((state) => ({
      value: state.name,
      label: state.name,
      leading: <Dot tone={toneForCategory(state.category)} />,
    }));
    // Keep the current state selectable even when the type's states have not loaded.
    return states.some((state) => state.value === item.state)
      ? states
      : [
          {
            value: item.state,
            label: item.state,
            leading: <Dot tone={catalog.tone(item.type, item.state)} />,
          },
          ...states,
        ];
  }, [catalog, item.state, item.type]);

  return (
    <PickerSheet
      open
      title="Change state"
      options={options}
      value={item.state}
      onSelect={(state) => void saver.save({ state })}
      onClose={onClose}
    />
  );
}

export function PriorityEditor({ item, saver, onClose }: EditorProps) {
  return (
    <PickerSheet
      open
      title="Priority"
      options={PRIORITY_OPTIONS}
      value={item.priority === undefined ? undefined : String(item.priority)}
      onSelect={(value) => void saver.save({ priority: Number(value) })}
      onClose={onClose}
    />
  );
}

const SEVERITY_OPTIONS = SEVERITIES.map((value) => ({ value, label: value }));

export function SeverityEditor({ item, saver, onClose }: EditorProps) {
  return (
    <PickerSheet
      open
      title="Severity"
      options={SEVERITY_OPTIONS}
      value={item.severity as (typeof SEVERITIES)[number] | undefined}
      onSelect={(severity) => void saver.save({ severity })}
      onClose={onClose}
    />
  );
}
