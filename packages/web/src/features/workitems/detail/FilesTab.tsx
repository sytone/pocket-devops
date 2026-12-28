import { Paperclip } from 'lucide-react';
import { useMemo } from 'react';
import type { WorkItemDetail } from '@pocket/shared';
import { EmptyState } from '@/ui';
import { toAttachmentFiles } from '../model/attachments';
import { FileCard } from './FileCard';
import styles from './FilesTab.module.css';

/** Files attached to the item. Adding attachments is done in Azure DevOps. */
export function FilesTab({ item }: { item: WorkItemDetail }) {
  const files = useMemo(() => toAttachmentFiles(item.relations), [item.relations]);

  if (files.length === 0) {
    return (
      <EmptyState
        icon={<Paperclip size={26} />}
        title="No files attached"
        description="Screenshots and documents attached to this item show up here."
      />
    );
  }
  return (
    <div className={styles.grid}>
      {files.map((file) => (
        <FileCard key={file.key} file={file} />
      ))}
    </div>
  );
}
