import { useMemo } from 'react';
import type { FileContent } from '@pocket/shared';
import { EmptyState } from '@/ui';
import { formatBytes } from '@/lib/format';
import { rawFileUrl } from '../../lib/urls';
import type { RefSelection } from '../../lib/version';
import { countLines, stripBom } from '../../lib/windowing';
import { Banner } from '../Banner';
import { BinaryCard } from './BinaryCard';
import { FileInfoBar } from './FileInfoBar';
import { ImageViewer } from './ImageViewer';
import { MarkdownViewer } from './MarkdownViewer';
import { TextViewer } from './TextViewer';
import styles from './FileViewer.module.css';

interface FileViewerProps {
  repo: string;
  gitRef?: RefSelection;
  file: FileContent;
  line?: number;
}

/** Chooses the right viewer for the kind of file the server detected. */
export function FileViewer({ repo, gitRef, file, line }: FileViewerProps) {
  const rawHref = rawFileUrl(repo, file.path, gitRef);
  const downloadHref = rawFileUrl(repo, file.path, gitRef, true);
  const isText = file.kind === 'text' || file.kind === 'markdown';
  const text = useMemo(() => stripBom(file.content ?? ''), [file.content]);
  const lines = useMemo(
    () => (isText && !file.truncated ? countLines(text) : undefined),
    [isText, file.truncated, text],
  );

  return (
    <div className={styles.root}>
      <FileInfoBar size={file.size} language={isText ? file.language : undefined} lines={lines} />
      {isText && file.truncated && (
        <div className={styles.pad}>
          <Banner
            tone="warning"
            action={
              <a href={rawHref} target="_blank" rel="noreferrer">
                Open the full file
              </a>
            }
          >
            Showing the first {formatBytes(text.length)} of {formatBytes(file.size)}. The rest is
            not loaded to keep this screen fast.
          </Banner>
        </div>
      )}
      {file.kind === 'binary' && (
        <BinaryCard
          name={file.name}
          size={file.size}
          rawHref={rawHref}
          downloadHref={downloadHref}
        />
      )}
      {file.kind === 'image' && (
        <ImageViewer src={rawHref} name={file.name} size={file.size} downloadHref={downloadHref} />
      )}
      {isText && text === '' && <EmptyState title="This file is empty" />}
      {isText && text !== '' && file.kind === 'markdown' && (
        <MarkdownViewer repo={repo} gitRef={gitRef} path={file.path} text={text} line={line} />
      )}
      {isText && text !== '' && file.kind === 'text' && (
        <TextViewer text={text} language={file.language} line={line} />
      )}
    </div>
  );
}
