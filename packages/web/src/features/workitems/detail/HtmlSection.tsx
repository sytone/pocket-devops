import { Pencil } from 'lucide-react';
import { Button, Html, Section } from '@/ui';
import styles from './HtmlSection.module.css';

interface Props {
  title: string;
  html: string | undefined;
  /** Opens the field's editor; omit for read-only content. */
  onEdit?: () => void;
  emptyText?: string;
}

/** A titled card with Azure DevOps HTML (description, acceptance criteria, repro steps…). */
export function HtmlSection({ title, html, onEdit, emptyText }: Props) {
  const hasContent = Boolean(html && html.trim());
  return (
    <Section
      title={title}
      action={
        onEdit && (
          <Button
            variant="ghost"
            size="sm"
            icon={<Pencil size={14} aria-hidden />}
            onClick={onEdit}
            aria-label={`Edit ${title.toLowerCase()}`}
          >
            Edit
          </Button>
        )
      }
    >
      <div className={styles.card}>
        {hasContent ? (
          <Html html={html ?? ''} />
        ) : (
          <p className={styles.empty}>{emptyText ?? `No ${title.toLowerCase()}.`}</p>
        )}
      </div>
    </Section>
  );
}
