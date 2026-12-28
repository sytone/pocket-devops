import { Download, ExternalLink, FileQuestion } from 'lucide-react';
import { formatBytes } from '@/lib/format';
import { ActionLink } from '../ActionLink';
import { IconTile } from '../IconTile';
import styles from './BinaryCard.module.css';

interface BinaryCardProps {
  name: string;
  size: number;
  rawHref: string;
  downloadHref: string;
}

/** Stand-in for files that cannot be shown as text: what it is, how big, and how to get it. */
export function BinaryCard({ name, size, rawHref, downloadHref }: BinaryCardProps) {
  return (
    <section className={styles.card} aria-label="Binary file">
      <IconTile tone="neutral" size={56}>
        <FileQuestion size={28} />
      </IconTile>
      <h2 className={styles.title}>Binary file</h2>
      <p className={styles.text}>
        <span className={styles.name}>{name}</span> cannot be previewed
        {size ? ` (${formatBytes(size)})` : ''}.
      </p>
      <div className={styles.actions}>
        <ActionLink
          variant="primary"
          href={downloadHref}
          download={name}
          icon={<Download size={18} />}
        >
          Download
        </ActionLink>
        <ActionLink href={rawHref} external icon={<ExternalLink size={18} />}>
          Open raw
        </ActionLink>
      </div>
    </section>
  );
}
