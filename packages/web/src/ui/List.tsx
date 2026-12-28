import { ChevronRight, ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './List.module.css';

/** Rounded container whose children are separated by hairlines. */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(styles.group, className)}>{children}</div>;
}

interface SectionProps {
  title: ReactNode;
  /** Right-aligned secondary action, usually a "See all" link. */
  action?: ReactNode;
  count?: number;
  children: ReactNode;
}

export function Section({ title, action, count, children }: SectionProps) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>
          {title}
          {count !== undefined && <span className={styles.count}>{count.toLocaleString()}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

interface ListRowProps {
  title: ReactNode;
  /** Muted lines under the title. */
  subtitle?: ReactNode;
  /** Small inline metadata under the subtitle (status, time, author). */
  meta?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  to?: string;
  /** External address, opened in a new tab. */
  href?: string;
  onClick?: () => void;
  /** Allow the title to wrap to two lines instead of truncating. */
  wrap?: boolean;
  /** Hide the chevron on navigable rows. */
  plain?: boolean;
  selected?: boolean;
}

/** One tappable row. Renders a link, a button or a static row depending on its props. */
export function ListRow({
  title,
  subtitle,
  meta,
  leading,
  trailing,
  to,
  href,
  onClick,
  wrap,
  plain,
  selected,
}: ListRowProps) {
  const interactive = Boolean(to ?? href ?? onClick);
  const content = (
    <>
      {leading && <span className={styles.leading}>{leading}</span>}
      <span className={styles.body}>
        <span className={cx(styles.title, wrap && styles.wrap)}>{title}</span>
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
        {meta && <span className={styles.meta}>{meta}</span>}
      </span>
      {trailing && <span className={styles.trailing}>{trailing}</span>}
      {interactive && !plain && !href && (
        <ChevronRight size={18} className={styles.chevron} aria-hidden />
      )}
      {href && <ExternalLink size={16} className={styles.chevron} aria-hidden />}
    </>
  );
  const className = cx(styles.row, interactive && styles.interactive, selected && styles.selected);

  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {content}
      </a>
    );
  }
  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
}

/** Label above a value, used in detail screens (Assigned to, Iteration, ...). */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <dt className={styles.fieldLabel}>{label}</dt>
      <dd className={styles.fieldValue}>{children}</dd>
    </div>
  );
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return <dl className={styles.fieldGrid}>{children}</dl>;
}
