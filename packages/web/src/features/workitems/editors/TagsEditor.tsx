import { EditSheet } from './EditSheet';
import { TagPicker } from './TagPicker';
import type { EditorProps } from './types';
import { useTagDraft } from './useTagDraft';

export function TagsEditor({ item, saver, onClose }: EditorProps) {
  const draft = useTagDraft(item.tags);

  const submit = async () => {
    if (await saver.save({ tags: draft.finalTags() })) onClose();
  };

  return (
    <EditSheet title="Edit tags" onClose={onClose} onSubmit={submit} saving={saver.saving} tall>
      <TagPicker draft={draft} disabled={saver.saving} />
    </EditSheet>
  );
}
