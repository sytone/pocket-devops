import { CloudDownload, Package, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { BuildArtifact } from '@pocket/shared';
import { Badge, Button, ConfirmSheet } from '@/ui';
import { cx } from '@/lib/cx';
import { formatBytes } from '@/lib/format';
import {
  artifactDownloadUrl,
  artifactKindLabel,
  downloadWarning,
  notDownloadableReason,
  warningCopy,
} from '../model/artifacts';
import { Notice } from './Notice';
import { startDownload } from './startDownload';
import styles from './ArtifactCard.module.css';

/** One artifact: its size is the headline, and anything large or of unknown size asks before it downloads. */
export function ArtifactCard({ runId, artifact }: { runId: number; artifact: BuildArtifact }) {
  const [confirming, setConfirming] = useState(false);
  const warning = downloadWarning(artifact);
  const url = artifactDownloadUrl(runId, artifact.name);
  const sizeText =
    artifact.sizeBytes === undefined ? 'Unknown size' : formatBytes(artifact.sizeBytes);

  const download = () => {
    if (warning) setConfirming(true);
    else startDownload(url);
  };

  return (
    <li className={styles.card}>
      <div className={styles.top}>
        <Package size={20} className={styles.icon} aria-hidden />
        <div className={styles.titles}>
          <span className={styles.name}>{artifact.name}</span>
          <span className={styles.kind}>{artifactKindLabel(artifact.kind)}</span>
        </div>
      </div>

      <div className={styles.sizeRow}>
        <span className={cx(styles.size, warning && styles.sizeWarn)}>
          {warning && <TriangleAlert size={18} aria-hidden />}
          {sizeText}
        </span>
        {warning === 'large' && <Badge tone="warning">Large</Badge>}
      </div>

      {artifact.downloadable ? (
        <Button
          block
          variant={warning ? 'secondary' : 'primary'}
          icon={<CloudDownload size={18} />}
          onClick={download}
        >
          Download
        </Button>
      ) : (
        <p className={styles.reason}>{notDownloadableReason(artifact.kind)}</p>
      )}

      <ConfirmSheet
        open={confirming}
        title={
          warning === 'unknown'
            ? 'Download an artifact of unknown size?'
            : 'Download this large artifact?'
        }
        confirmLabel={warning === 'unknown' ? 'Download anyway' : `Download ${sizeText}`}
        danger
        description={warningCopy(artifact)}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          startDownload(url);
        }}
      >
        <Notice tone="warning" title={artifact.name}>
          The file is streamed through the gateway on this computer. You can stop the download from
          your browser at any time.
        </Notice>
      </ConfirmSheet>
    </li>
  );
}
