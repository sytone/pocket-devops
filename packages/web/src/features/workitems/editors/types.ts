import type { WorkItemDetail } from '@pocket/shared';
import type { useSaveWorkItem } from '../mutations';

/** What the detail screen hands every editor: the item, how to save, and how to dismiss. */
export type Saver = ReturnType<typeof useSaveWorkItem>;

export interface EditorProps {
  item: WorkItemDetail;
  saver: Saver;
  onClose: () => void;
}

/** Every field that has an editor; the detail screen opens one at a time. */
export type EditableField =
  | 'title'
  | 'state'
  | 'assignee'
  | 'priority'
  | 'severity'
  | 'area'
  | 'iteration'
  | 'tags'
  | 'effort'
  | 'remaining'
  | 'description'
  | 'acceptance'
  | 'repro';
