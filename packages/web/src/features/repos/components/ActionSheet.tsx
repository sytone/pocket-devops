import type { ReactNode } from 'react';
import { Group, ListRow, Sheet } from '@/ui';
import { IconTile } from './IconTile';

export interface SheetAction {
  key: string;
  label: string;
  description?: string;
  icon: ReactNode;
  onSelect: () => void | Promise<unknown>;
}

interface ActionSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  actions: readonly SheetAction[];
}

/** Bottom sheet of one-tap actions. It closes itself once an action has run. */
export function ActionSheet({ open, onClose, title, actions }: ActionSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Group>
        {actions.map((action) => (
          <ListRow
            key={action.key}
            plain
            leading={<IconTile size={36}>{action.icon}</IconTile>}
            title={action.label}
            subtitle={action.description}
            onClick={() => {
              onClose();
              void action.onSelect();
            }}
          />
        ))}
      </Group>
    </Sheet>
  );
}
