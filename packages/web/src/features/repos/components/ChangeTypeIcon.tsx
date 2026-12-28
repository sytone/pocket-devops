import {
  ArrowLeftRight,
  FileDiff,
  FileMinus,
  FilePen,
  FilePlus,
  type LucideIcon,
} from 'lucide-react';
import type { ChangeType } from '@pocket/shared';
import { changeLabel, changeTone } from '../lib/changes';
import { IconTile } from './IconTile';

const ICONS: Record<ChangeType, LucideIcon> = {
  add: FilePlus,
  edit: FilePen,
  delete: FileMinus,
  rename: ArrowLeftRight,
  other: FileDiff,
};

interface ChangeTypeIconProps {
  type: ChangeType;
  size?: number;
}

/** Added / modified / deleted / renamed marker. The shape differs per type, so colour is never the only signal. */
export function ChangeTypeIcon({ type, size = 32 }: ChangeTypeIconProps) {
  const Icon = ICONS[type];
  return (
    <IconTile tone={changeTone(type)} size={size} label={changeLabel(type)}>
      <Icon size={Math.round(size * 0.55)} strokeWidth={2} />
    </IconTile>
  );
}
