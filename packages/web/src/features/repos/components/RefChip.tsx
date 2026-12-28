import { ChevronDown, GitBranch, GitCommitHorizontal, Tag } from 'lucide-react';
import { cx } from '@/lib/cx';
import { refLabel, type RefSelection } from '../lib/version';
import styles from './RefChip.module.css';

interface RefChipProps {
  /** `undefined` shows the default branch. */
  selection: RefSelection | undefined;
  defaultBranch?: string;
  onClick: () => void;
  /** Small caption above the name, e.g. "Base" in the compare screen. */
  caption?: string;
  /** Shown instead of the default branch when nothing is selected yet. */
  placeholder?: string;
  className?: string;
}

const ICONS = { branch: GitBranch, tag: Tag, commit: GitCommitHorizontal } as const;

/** Button that shows the current branch, tag or commit and opens the ref picker. */
export function RefChip({
  selection,
  defaultBranch,
  onClick,
  caption,
  placeholder,
  className,
}: RefChipProps) {
  const Icon = ICONS[selection?.kind ?? 'branch'];
  const label = !selection && placeholder ? placeholder : refLabel(selection, defaultBranch);
  return (
    <button
      type="button"
      className={cx(styles.chip, caption && styles.withCaption, className)}
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={`${caption ? `${caption}: ` : 'Branch or tag: '}${label}. Change`}
    >
      <Icon size={16} className={styles.icon} aria-hidden />
      <span className={styles.text}>
        {caption && <span className={styles.caption}>{caption}</span>}
        <span className={cx(styles.label, selection?.kind === 'commit' && 'mono')}>{label}</span>
      </span>
      <ChevronDown size={16} className={styles.caret} aria-hidden />
    </button>
  );
}
