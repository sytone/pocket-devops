import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from '@/lib/cx';
import styles from './ActionLink.module.css';

interface ActionLinkProps {
  children: ReactNode;
  icon?: ReactNode;
  variant?: 'primary' | 'secondary';
  /** In-app route. */
  to?: string;
  /** Plain address, for files and other servers. */
  href?: string;
  /** Asks the browser to save the file instead of showing it (with `href`). */
  download?: string;
  /** Opens in a new tab (with `href`). */
  external?: boolean;
}

/** A real link that looks like a button, so a navigation never has to hide a button inside a link. */
export function ActionLink({
  children,
  icon,
  variant = 'secondary',
  to,
  href,
  download,
  external,
}: ActionLinkProps) {
  const className = cx(styles.link, styles[variant]);
  const content = (
    <>
      {icon}
      <span>{children}</span>
    </>
  );
  if (to) {
    return (
      <Link className={className} to={to}>
        {content}
      </Link>
    );
  }
  return (
    <a
      className={className}
      href={href}
      download={download}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
    >
      {content}
    </a>
  );
}
