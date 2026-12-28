import {
  ClipboardList,
  GitPullRequest,
  House,
  Search,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { NavLink } from 'react-router';
import { cx } from '@/lib/cx';
import styles from './TabBar.module.css';

interface Tab {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const TABS: readonly Tab[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/work', label: 'Work', icon: ClipboardList },
  { to: '/code', label: 'Code', icon: GitPullRequest },
  { to: '/pipelines', label: 'Pipelines', icon: Workflow },
  { to: '/search', label: 'Search', icon: Search },
];

/** Bottom navigation, within thumb reach. Only shown on top-level screens. */
export function TabBar() {
  return (
    <nav className={styles.bar} aria-label="Main">
      <div className={styles.inner}>
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => cx(styles.tab, isActive && styles.active)}
          >
            <span className={styles.icon}>
              <Icon size={22} strokeWidth={2.2} aria-hidden />
            </span>
            <span className={styles.label}>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
