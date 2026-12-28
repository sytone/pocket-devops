import { Plus } from 'lucide-react';
import type { FormEvent } from 'react';
import { Button, Section, TextAreaField, TextField } from '@/ui';
import { BottomBarLayout } from '../components/BottomBarLayout';
import { TagPicker } from '../editors/TagPicker';
import { TITLE_MAX } from '../model/validation';
import { CreateFields } from './CreateFields';
import { ParentCard, useParentMissing } from './ParentCard';
import type { CreateForm } from './useCreateForm';
import styles from './NewWorkItemForm.module.css';

interface Props {
  form: CreateForm;
}

/** The create form: title and description, the property rows, tags, and a sticky "Create" button. */
export function NewWorkItemForm({ form }: Props) {
  const { draft, patch, errors, tagDraft, creating, submit } = form;
  const parentMissing = useParentMissing(draft.parentId);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Pickers render in portals; their submit events bubble here through React but are not ours.
    if (event.target !== event.currentTarget) return;
    void submit();
  };

  const action = (
    <Button
      type="submit"
      variant="primary"
      block
      loading={creating}
      disabled={parentMissing}
      icon={<Plus size={18} aria-hidden />}
    >
      {draft.type ? `Create ${draft.type}` : 'Create'}
    </Button>
  );

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <BottomBarLayout bar={action}>
        <div className={styles.fields}>
          <TextField
            label="Title"
            placeholder="What needs to be done?"
            value={draft.title}
            onChange={(event) => patch({ title: event.target.value })}
            error={errors.title}
            hint={`${draft.title.trim().length} / ${TITLE_MAX}`}
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="done"
            disabled={creating}
            required
          />
          <TextAreaField
            label="Description"
            placeholder="Optional. Add context, steps or a goal."
            value={draft.description}
            onChange={(event) => patch({ description: event.target.value })}
            rows={5}
            disabled={creating}
          />
        </div>

        {draft.parentId !== undefined && (
          <ParentCard parentId={draft.parentId} onRemove={() => patch({ parentId: undefined })} />
        )}

        <Section title="Details">
          <CreateFields form={form} />
        </Section>

        <Section title="Tags">
          <div className={styles.tags}>
            <TagPicker draft={tagDraft} disabled={creating} />
          </div>
        </Section>
      </BottomBarLayout>
    </form>
  );
}
