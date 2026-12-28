import { useState } from 'react';
import { Group, ListRow, Sheet, TextAreaField } from '@/ui';
import type { WorkItemDraft } from '../model/patch';
import {
  isPlainEditable,
  isUnchangedText,
  simpleHtmlToText,
  textToFieldHtml,
} from '../model/richtext';
import { EditSheet } from './EditSheet';
import styles from './RichTextEditor.module.css';
import type { EditorProps } from './types';
import { useFocusOnOpen } from './useFocusOnOpen';

export type RichField = 'description' | 'acceptance' | 'repro';

const FIELDS = {
  description: { label: 'Description', key: 'description' },
  acceptance: { label: 'Acceptance criteria', key: 'acceptanceCriteria' },
  repro: { label: 'Repro steps', key: 'reproSteps' },
} as const;

interface Props extends EditorProps {
  field: RichField;
}

const htmlOf = (props: EditorProps, field: RichField) =>
  field === 'description'
    ? props.item.description
    : field === 'acceptance'
      ? props.item.acceptanceCriteria
      : props.item.reproSteps;

/** Edits a rich-text field as plain text, or explains why it cannot when the existing content has rich formatting. */
export function RichTextEditor(props: Props) {
  const html = htmlOf(props, props.field);
  return isPlainEditable(html) ? (
    <PlainTextEditor {...props} html={html} />
  ) : (
    <RichContentNotice {...props} />
  );
}

function PlainTextEditor({ field, saver, onClose, html }: Props & { html: string | undefined }) {
  const { label, key } = FIELDS[field];
  const [text, setText] = useState(() => simpleHtmlToText(html));
  const focusRef = useFocusOnOpen();

  const submit = async () => {
    if (isUnchangedText(html, text)) return onClose();
    const draft: Partial<WorkItemDraft> = { [key]: textToFieldHtml(text) };
    if (await saver.save(draft)) onClose();
  };

  return (
    <EditSheet
      title={`Edit ${label.toLowerCase()}`}
      onClose={onClose}
      onSubmit={submit}
      saving={saver.saving}
      tall
    >
      <div ref={focusRef}>
        <TextAreaField
          label={label}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={12}
          hint="Plain text. Line breaks are kept."
          disabled={saver.saving}
        />
      </div>
    </EditSheet>
  );
}

function RichContentNotice({ field, item, onClose }: Props) {
  const { label } = FIELDS[field];
  return (
    <Sheet open onClose={onClose} title={`Edit ${label.toLowerCase()}`}>
      <p className={styles.notice}>
        This {label.toLowerCase()} has rich formatting such as images, tables or links. Editing it
        here would flatten that formatting, so it is read-only in this app.
      </p>
      <Group>
        <ListRow
          title="Open in Azure DevOps"
          subtitle="Make rich edits in the web UI"
          href={item.webUrl}
        />
      </Group>
    </Sheet>
  );
}
