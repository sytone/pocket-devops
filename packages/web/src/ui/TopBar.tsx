import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';
import type { ReactNode } from 'react';
import { IconButton } from './Button';
import styles from './TopBar.module.css';

interface TopBarProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Show a back button. A string navigates to that path, `true` goes back in history. */
  back?: boolean | string;
  actions?: ReactNode;
  /** Large left-aligned title used on top-level screens. */
  large?: boolean;
}

export function TopBar({ title, subtitle, back, actions, large }: TopBarProps) {
  const navigate = useNavigate();
  const goBack = () => {
    if (typeof back === 'string') navigate(back);
    // React Router numbers its history entries; 0 means this page is the first one in the app.
    else if (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) navigate(-1);
    else navigate('/');
  };

  return (
    <header className={styles.bar}>
      <div className={styles.row}>
        {back && (
          <IconButton label="Back" onClick={goBack} className={styles.back}>
            <ArrowLeft size={22} />
          </IconButton>
        )}
        <div className={large ? styles.titlesLarge : styles.titles}>
          <h1 className={large ? styles.largeTitle : styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </header>
  );
}
