import { useMemo, useState } from 'react';
import { Markdown, Segmented } from '@/ui';
import { resolveRepoImage, resolveRepoLink, type MarkdownContext } from '../../lib/markdown-links';
import { parentPath } from '../../lib/paths';
import type { RefSelection } from '../../lib/version';
import { TextViewer } from './TextViewer';
import styles from './MarkdownViewer.module.css';

type Mode = 'preview' | 'source';

const MODES = [
  { value: 'preview', label: 'Preview' },
  { value: 'source', label: 'Source' },
] as const;

interface MarkdownViewerProps {
  repo: string;
  gitRef?: RefSelection;
  path: string;
  text: string;
  /** A line deep link only makes sense in the source, so it opens there. */
  line?: number;
}

/** Rendered markdown with a switch to the raw source. Relative links and images resolve against the file's folder. */
export function MarkdownViewer({ repo, gitRef, path, text, line }: MarkdownViewerProps) {
  const [mode, setMode] = useState<Mode>(line ? 'source' : 'preview');
  const context = useMemo<MarkdownContext>(
    () => ({ repo, dir: parentPath(path), ref: gitRef }),
    [repo, path, gitRef],
  );

  return (
    <div className={styles.root}>
      <div className={styles.switch}>
        <Segmented label="Markdown view" options={MODES} value={mode} onChange={setMode} />
      </div>
      {mode === 'preview' ? (
        <article className={styles.preview}>
          <Markdown
            source={text}
            resolveImage={(src) => resolveRepoImage(src, context)}
            resolveLink={(href) => resolveRepoLink(href, context)}
          />
        </article>
      ) : (
        <TextViewer text={text} language="markdown" line={line} />
      )}
    </div>
  );
}
