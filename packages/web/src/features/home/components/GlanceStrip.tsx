import { CircleAlert, GitPullRequest, ListChecks } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from '@/lib/cx';
import { routes } from '@/lib/routes';
import { countLabel, type CountLike } from '../summary';
import styles from './GlanceStrip.module.css';

interface Tile {
  key: string;
  label: string;
  to: string;
  icon: ReactNode;
  list: CountLike & { isPending: boolean; isError: boolean };
  /** Highlights the tile when the number is above zero and worth acting on. */
  attention?: 'danger' | 'accent';
}

interface GlanceStripProps {
  assigned: Tile['list'];
  toReview: Tile['list'];
  myPullRequests: Tile['list'];
  failedRuns: Tile['list'];
}

/** Four numbers that answer "what needs me this morning?", each a shortcut to its list. */
export function GlanceStrip({ assigned, toReview, myPullRequests, failedRuns }: GlanceStripProps) {
  const tiles: Tile[] = [
    {
      key: 'work',
      label: 'Assigned to me',
      to: routes.workItems({ view: 'mine' }),
      icon: <ListChecks size={18} />,
      list: assigned,
    },
    {
      key: 'review',
      label: 'To review',
      to: routes.code({ tab: 'prs' }),
      icon: <GitPullRequest size={18} />,
      list: toReview,
      attention: 'accent',
    },
    {
      key: 'prs',
      label: 'My open PRs',
      to: routes.code({ tab: 'prs' }),
      icon: <GitPullRequest size={18} />,
      list: myPullRequests,
    },
    {
      key: 'failed',
      label: 'My failed runs',
      to: routes.pipelines({ tab: 'runs' }),
      icon: <CircleAlert size={18} />,
      list: failedRuns,
      attention: 'danger',
    },
  ];

  return (
    <div className={styles.strip}>
      {tiles.map(({ key, label, to, icon, list, attention }) => {
        const count = list.isPending ? '–' : list.isError ? '!' : countLabel(list);
        const hot = attention && !list.isPending && !list.isError && count !== '0';
        return (
          <Link
            key={key}
            to={to}
            className={cx(styles.tile, hot && attention && styles[attention])}
            aria-label={`${label}: ${count}`}
          >
            <span className={styles.icon}>{icon}</span>
            <span className={styles.count}>{count}</span>
            <span className={styles.label}>{label}</span>
          </Link>
        );
      })}
    </div>
  );
}
