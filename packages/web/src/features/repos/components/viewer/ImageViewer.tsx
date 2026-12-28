import { Download, Maximize2, Minimize2 } from 'lucide-react';
import { useState } from 'react';
import { Button, EmptyState } from '@/ui';
import { formatBytes } from '@/lib/format';
import { ActionLink } from '../ActionLink';
import styles from './ImageViewer.module.css';

interface ImageViewerProps {
  src: string;
  downloadHref: string;
  name: string;
  size?: number;
}

/** Image at the width of the screen, with a switch to its real size for inspection. Pinch zoom stays available. */
export function ImageViewer({ src, downloadHref, name, size }: ImageViewerProps) {
  const [actualSize, setActualSize] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <EmptyState
        title="This image could not be shown"
        description={
          size
            ? `The file is ${formatBytes(size)}. Your browser may not support its format.`
            : 'Your browser may not support its format.'
        }
        action={
          <ActionLink href={downloadHref} download={name} icon={<Download size={18} />}>
            Download
          </ActionLink>
        }
      />
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.stage} data-actual={actualSize || undefined}>
        <img
          className={styles.image}
          src={src}
          alt={name}
          decoding="async"
          onError={() => setFailed(true)}
          onClick={() => setActualSize((value) => !value)}
        />
      </div>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          size="sm"
          icon={actualSize ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          onClick={() => setActualSize((value) => !value)}
        >
          {actualSize ? 'Fit to screen' : 'Actual size'}
        </Button>
      </div>
    </div>
  );
}
