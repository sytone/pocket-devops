import { GitCompareArrows } from 'lucide-react';
import { Link } from 'react-router';
import { Tabs } from '@/ui';
import { compareUrl, type RepoTab } from '../lib/urls';
import { type RefSelection } from '../lib/version';
import { RefChip } from './RefChip';
import styles from './RepoToolbar.module.css';

const TABS: readonly { value: RepoTab; label: string }[] = [
  { value: 'files', label: 'Files' },
  { value: 'commits', label: 'Commits' },
  { value: 'branches', label: 'Branches' },
  { value: 'tags', label: 'Tags' },
];

interface RepoToolbarProps {
  repo: string;
  defaultBranch: string;
  selection: RefSelection | undefined;
  tab: RepoTab;
  onTab: (tab: RepoTab) => void;
  onPickRef: () => void;
}

/** Sticky strip of the repository browser: which ref is open, a shortcut to compare it, and the section tabs. */
export function RepoToolbar({
  repo,
  defaultBranch,
  selection,
  tab,
  onTab,
  onPickRef,
}: RepoToolbarProps) {
  const canCompare = selection?.kind === 'branch' && selection.name !== defaultBranch;
  // Branches and tags are lists of refs themselves, so the chip would only repeat what they show.
  const showRef = tab === 'files' || tab === 'commits';
  return (
    <div className={styles.root}>
      {showRef && (
        <div className={styles.refRow}>
          <RefChip selection={selection} defaultBranch={defaultBranch} onClick={onPickRef} />
          {canCompare && (
            <Link className={styles.compare} to={compareUrl(repo, defaultBranch, selection.name)}>
              <GitCompareArrows size={16} aria-hidden />
              <span className="truncate">Compare with {defaultBranch}</span>
            </Link>
          )}
        </div>
      )}
      <Tabs label="Repository sections" options={TABS} value={tab} onChange={onTab} />
    </div>
  );
}
