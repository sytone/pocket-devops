import { AmountEditor } from './AmountEditor';
import { AssigneeEditor } from './AssigneeEditor';
import { AreaEditor, IterationEditor } from './ClassificationEditors';
import { PriorityEditor, SeverityEditor, StateEditor } from './PickerEditors';
import { RichTextEditor } from './RichTextEditor';
import { TagsEditor } from './TagsEditor';
import { TitleEditor } from './TitleEditor';
import type { EditableField, EditorProps } from './types';

interface Props extends EditorProps {
  /** The field being edited; null renders nothing. */
  field: EditableField | null;
}

/**
 * Mounts the editor for the active field. Each editor starts from the item as it is when opened,
 * so nothing is carried over between fields.
 */
export function EditorHost({ field, ...props }: Props) {
  switch (field) {
    case 'title':
      return <TitleEditor {...props} />;
    case 'state':
      return <StateEditor {...props} />;
    case 'assignee':
      return <AssigneeEditor {...props} />;
    case 'priority':
      return <PriorityEditor {...props} />;
    case 'severity':
      return <SeverityEditor {...props} />;
    case 'area':
      return <AreaEditor {...props} />;
    case 'iteration':
      return <IterationEditor {...props} />;
    case 'tags':
      return <TagsEditor {...props} />;
    case 'effort':
      return <AmountEditor {...props} kind="effort" />;
    case 'remaining':
      return <AmountEditor {...props} kind="remaining" />;
    case 'description':
    case 'acceptance':
    case 'repro':
      return <RichTextEditor {...props} field={field} />;
    default:
      return null;
  }
}
