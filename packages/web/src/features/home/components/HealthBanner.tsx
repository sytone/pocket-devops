import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';
import { useHealth } from '@/api/meta';
import { routes } from '@/lib/routes';
import styles from './HealthBanner.module.css';

/** Appears only when the server cannot reach Azure DevOps, with the fix up front. */
export function HealthBanner() {
  const { data } = useHealth();
  if (!data || data.auth.ok) return null;

  return (
    <div className={styles.banner} role="alert">
      <ShieldAlert size={22} className={styles.icon} aria-hidden />
      <div className={styles.text}>
        <strong>Azure DevOps sign-in needed</strong>
        <p>{data.auth.error ?? 'The server could not get a token from the Azure CLI.'}</p>
        {data.auth.hint && <code>{data.auth.hint}</code>}
        <Link to={routes.settings}>Connection details</Link>
      </div>
    </div>
  );
}
