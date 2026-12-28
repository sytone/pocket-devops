import { BookOpen } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import type { TreeEntry } from '@pocket/shared';
import { Markdown, QueryView, Skeleton } from '@/ui';
import { formatBytes } from '@/lib/format';
import { useFile } from '../api';
import { resolveRepoImage, resolveRepoLink, type MarkdownContext } from '../lib/markdown-links';
import { fileUrl } from '../lib/urls';
import type { RefSelection } from '../lib/version';
import styles from './ReadmeCard.module.css';

interface ReadmeCardProps {
  repo: string;
  gitRef?: RefSelection;
  /** Folder that holds the README. */
  dir: string;
  readme: TreeEntry;
  siblings: readonly TreeEntry[];
}

/** The folder's README, rendered under the file list the way the web UI does. */
export function ReadmeCard({ repo, gitRef, dir, readme, siblings }: ReadmeCardProps) {
  const query = useFile({ repo, ref: gitRef, path: readme.path });
  const context = useMemo<MarkdownContext>(
    () => ({ repo, dir, ref: gitRef, siblings }),
    [repo, dir, gitRef, siblings],
  );

  return (
    <section className={styles.card} aria-label={readme.name}>
      <header className={styles.header}>
        <BookOpen size={16} aria-hidden />
        <Link className={styles.name} to={fileUrl(repo, readme.path, { ref: gitRef })}>
          {readme.name}
        </Link>
      </header>
      <div className={styles.body}>
        <QueryView query={query} skeleton={<ReadmeSkeleton />}>
          {(file) =>
            file.content ? (
              <>
                <Markdown
                  source={file.content}
                  resolveImage={(src) => resolveRepoImage(src, context)}
                  resolveLink={(href) => resolveRepoLink(href, context)}
                />
                {file.truncated && (
                  <p className={styles.note}>
                    Showing the first part of this {formatBytes(file.size)} file.{' '}
                    <Link to={fileUrl(repo, readme.path, { ref: gitRef })}>Open the full file</Link>
                  </p>
                )}
              </>
            ) : (
              <p className={styles.note}>This README is empty.</p>
            )
          }
        </QueryView>
      </div>
    </section>
  );
}

function ReadmeSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden>
      <Skeleton width="45%" height={22} />
      <Skeleton width="100%" height={14} />
      <Skeleton width="92%" height={14} />
      <Skeleton width="70%" height={14} />
    </div>
  );
}
