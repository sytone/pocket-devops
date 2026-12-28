import { FileText, Paperclip } from 'lucide-react';
import { useState } from 'react';
import { formatBytes } from '@/lib/format';
import type { AttachmentFile } from '../model/attachments';
import styles from './FileCard.module.css';

/** One attachment. Images preview inline and open full size; everything else is a download link. */
export function FileCard({ file }: { file: AttachmentFile }) {
  const [broken, setBroken] = useState(false);
  const preview = file.image && !broken;

  return (
    <a
      className={styles.card}
      href={file.url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open ${file.name}`}
    >
      {preview ? (
        <img
          className={styles.preview}
          src={file.url}
          alt={file.name}
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        <span className={styles.fileIcon}>
          {file.image ? <Paperclip size={22} aria-hidden /> : <FileText size={22} aria-hidden />}
        </span>
      )}
      <span className={styles.info}>
        <span className={styles.name}>{file.name}</span>
        <span className={styles.size}>
          {file.sizeBytes !== undefined ? formatBytes(file.sizeBytes) : 'Unknown size'}
          {file.comment ? ` · ${file.comment}` : ''}
        </span>
      </span>
    </a>
  );
}
