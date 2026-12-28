import { FileCode2, GitBranch } from 'lucide-react';
import { Link } from 'react-router';
import type { CodeSearchHit } from '@pocket/shared';
import { routes } from '@/lib/routes';
import { Badge } from '@/ui';
import { dirName } from '@/lib/format';
import { Highlight } from './Highlight';
import styles from './CodeHitCard.module.css';

/** One matching file: where it lives, plus tappable snippets that open the file at that line. */
export function CodeHitCard({ hit }: { hit: CodeSearchHit }) {
  const fileLink = (line?: number) =>
    routes.file(hit.repo.name, { path: hit.path, ref: hit.branch, line });
  const extra = hit.matchCount - hit.snippets.length;

  return (
    <article className={styles.card}>
      <Link to={fileLink(hit.snippets[0]?.line)} className={styles.head}>
        <FileCode2 size={20} className={styles.icon} aria-hidden />
        <span className={styles.titles}>
          <span className={styles.name}>{hit.fileName}</span>
          <span className={styles.path}>
            {hit.repo.name} · {dirName(hit.path) || '/'}
          </span>
        </span>
        <Badge tone="neutral">{hit.matchCount}</Badge>
      </Link>

      {hit.branch && (
        <p className={styles.branch}>
          <GitBranch size={13} aria-hidden /> {hit.branch}
        </p>
      )}

      {hit.snippets.length > 0 && (
        <div className={styles.snippets}>
          {hit.snippets.map((snippet) => (
            <Link key={snippet.line} to={fileLink(snippet.line)} className={styles.snippet}>
              <span className={styles.line}>{snippet.line}</span>
              <code className={styles.code}>
                <Highlight text={snippet.text} ranges={snippet.ranges} />
              </code>
            </Link>
          ))}
          {extra > 0 && (
            <p className={styles.more}>
              +{extra} more {extra === 1 ? 'match' : 'matches'} in this file
            </p>
          )}
        </div>
      )}
    </article>
  );
}
