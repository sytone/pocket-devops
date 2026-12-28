import { ChevronRight, FolderGit2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { cx } from '@/lib/cx';
import { breadcrumbs } from '../lib/paths';
import styles from './Breadcrumbs.module.css';

interface BreadcrumbsProps {
  repoName: string;
  /** Folder currently shown, repo-rooted. */
  path: string;
  onNavigate: (path: string) => void;
}

/** Scrollable path bar. Every folder is a button; the bar keeps the current folder in view. */
export function Breadcrumbs({ repoName, path, onNavigate }: BreadcrumbsProps) {
  const crumbs = useMemo(() => breadcrumbs(path, repoName), [path, repoName]);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollLeft = element.scrollWidth;
  }, [path]);

  return (
    <nav className={styles.nav} aria-label="Folder path">
      <div className={styles.scroller} ref={scroller}>
        <ol className={styles.list}>
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li key={crumb.path} className={styles.item}>
                {index > 0 && <ChevronRight size={14} className={styles.separator} aria-hidden />}
                {last ? (
                  <span className={cx(styles.crumb, styles.current)} aria-current="page">
                    {index === 0 && <FolderGit2 size={15} aria-hidden />}
                    <span className="truncate">{crumb.name}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    className={styles.crumb}
                    onClick={() => onNavigate(crumb.path)}
                  >
                    {index === 0 && <FolderGit2 size={15} aria-hidden />}
                    <span className="truncate">{crumb.name}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
