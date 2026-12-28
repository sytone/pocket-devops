import { useState } from 'react';
import type { WorkItemDetail } from '@pocket/shared';
import { EditorHost } from '../editors/EditorHost';
import type { EditableField } from '../editors/types';
import { acceptanceSupport, reproSupport } from '../model/capabilities';
import { useSaveWorkItem } from '../mutations';
import { ActivityFacts } from './ActivityFacts';
import { DetailHeader } from './DetailHeader';
import { FieldsCard } from './FieldsCard';
import { HtmlSection } from './HtmlSection';
import { RelatedItems } from './RelatedItems';
import styles from './DetailsTab.module.css';

interface Props {
  item: WorkItemDetail;
  onSeeLinks: () => void;
}

/** Everything about the item itself. Tapping a value opens its editor in a bottom sheet. */
export function DetailsTab({ item, onSeeLinks }: Props) {
  const saver = useSaveWorkItem(item);
  const [editing, setEditing] = useState<EditableField | null>(null);
  const acceptance = acceptanceSupport(item);
  const repro = reproSupport(item);

  return (
    <div className={styles.stack}>
      <DetailHeader
        item={item}
        onEditTitle={() => setEditing('title')}
        onEditState={() => setEditing('state')}
      />
      <FieldsCard item={item} onEdit={setEditing} />

      <HtmlSection
        title="Description"
        html={item.description}
        onEdit={() => setEditing('description')}
        emptyText="No description yet."
      />
      {acceptance.show && (
        <HtmlSection
          title="Acceptance criteria"
          html={item.acceptanceCriteria}
          onEdit={() => setEditing('acceptance')}
          emptyText="No acceptance criteria yet."
        />
      )}
      {repro.show && (
        <HtmlSection
          title="Repro steps"
          html={item.reproSteps}
          onEdit={() => setEditing('repro')}
          emptyText="No repro steps yet."
        />
      )}
      {item.systemInfo && <HtmlSection title="System info" html={item.systemInfo} />}

      <RelatedItems item={item} onSeeLinks={onSeeLinks} />
      <ActivityFacts item={item} />

      <EditorHost field={editing} item={item} saver={saver} onClose={() => setEditing(null)} />
    </div>
  );
}
