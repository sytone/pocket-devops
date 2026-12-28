import { Check, GitBranch, GitCommitHorizontal, Tag } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import type { RefInfo } from '@pocket/shared';
import { Badge, EmptyState, ErrorState, ListSkeleton, SearchField, Segmented, Sheet } from '@/ui';
import { cx } from '@/lib/cx';
import { useRefs, type RefListKind } from '../api';
import { commitFromQuery, isRefListCapped, orderRefs, sameSelection } from '../lib/refs';
import { shortSha, type RefSelection } from '../lib/version';
import styles from './RefPickerSheet.module.css';

export type PickableKind = 'branch' | 'tag';

interface RefPickerSheetProps {
  open: boolean;
  onClose: () => void;
  repo: string;
  title?: string;
  /** Current choice; `undefined` means the default branch. */
  value: RefSelection | undefined;
  defaultBranch: string;
  /** Called with the chosen ref. Closing the sheet is handled here. */
  onSelect: (selection: RefSelection) => void;
  /** Which kinds of ref can be chosen. Tags are left out where the server cannot use them (compare). */
  kinds?: readonly PickableKind[];
  /** Offer "Use commit …" when a full commit id is typed. */
  allowCommit?: boolean;
}

/** Branch / tag / commit chooser with server-side search, since a repository can have hundreds of branches. */
export function RefPickerSheet({
  open,
  onClose,
  title = 'Choose a branch or tag',
  ...rest
}: RefPickerSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title} tall>
      <RefPickerBody onClose={onClose} {...rest} />
    </Sheet>
  );
}

const LIST_KIND: Record<PickableKind, RefListKind> = { branch: 'heads', tag: 'tags' };

type BodyProps = Omit<RefPickerSheetProps, 'open' | 'title'>;

// Its own component so the search text and tab reset each time the sheet opens.
function RefPickerBody({
  onClose,
  repo,
  value,
  defaultBranch,
  onSelect,
  kinds = ['branch', 'tag'],
  allowCommit = true,
}: BodyProps) {
  const [kind, setKind] = useState<PickableKind>(
    value?.kind === 'tag' && kinds.includes('tag') ? 'tag' : 'branch',
  );
  const [query, setQuery] = useState('');
  const refs = useRefs({ repo, kind: LIST_KIND[kind], q: query.trim() });
  const current = value ?? { kind: 'branch' as const, name: defaultBranch };
  const commit = allowCommit ? commitFromQuery(query) : undefined;
  const ordered = useMemo(() => orderRefs(refs.data ?? []), [refs.data]);

  const choose = (selection: RefSelection) => {
    onSelect(selection);
    onClose();
  };

  const kindOptions = kinds.map((option) => ({
    value: option,
    label: option === 'branch' ? 'Branches' : 'Tags',
  }));

  return (
    <>
      <div className={styles.controls}>
        {kinds.length > 1 && (
          <Segmented label="Kind of ref" options={kindOptions} value={kind} onChange={setKind} />
        )}
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={kind === 'branch' ? 'Search branches' : 'Search tags'}
          label={kind === 'branch' ? 'Search branches' : 'Search tags'}
          debounceMs={300}
        />
      </div>

      <div
        className={styles.list}
        role="listbox"
        aria-label={kind === 'branch' ? 'Branches' : 'Tags'}
        aria-busy={refs.isFetching}
      >
        {commit && (
          <RefOption
            icon={<GitCommitHorizontal size={18} />}
            label={`Use commit ${shortSha(commit.name)}`}
            description="Browse the repository at this exact commit"
            mono
            selected={sameSelection(current, commit)}
            onSelect={() => choose(commit)}
          />
        )}
        {refs.isPending ? (
          <ListSkeleton rows={6} />
        ) : refs.isError && refs.data === undefined ? (
          <ErrorState error={refs.error} onRetry={() => void refs.refetch()} />
        ) : (
          <>
            {ordered.map((ref) => (
              <RefOption
                key={ref.fullName}
                icon={kind === 'branch' ? <GitBranch size={18} /> : <Tag size={18} />}
                label={ref.name}
                badge={ref.isDefault ? 'Default' : undefined}
                selected={sameSelection(current, { kind, name: ref.name })}
                onSelect={() => choose({ kind, name: ref.name })}
              />
            ))}
            {ordered.length === 0 && !commit && (
              <EmptyState
                title={query.trim() ? 'No matches' : kind === 'branch' ? 'No branches' : 'No tags'}
                description={query.trim() ? `Nothing contains “${query.trim()}”.` : undefined}
              />
            )}
            <CapNotice refs={ordered} query={query} />
          </>
        )}
      </div>
    </>
  );
}

function CapNotice({ refs, query }: { refs: RefInfo[]; query: string }) {
  if (!isRefListCapped(refs.length)) return null;
  return (
    <p className={styles.notice}>
      {query.trim()
        ? 'Showing the first matches. Type more to narrow the list.'
        : 'Showing the first 100. Search to find others.'}
    </p>
  );
}

interface RefOptionProps {
  icon: ReactNode;
  label: string;
  description?: string;
  badge?: string;
  mono?: boolean;
  selected: boolean;
  onSelect: () => void;
}

function RefOption({ icon, label, description, badge, mono, selected, onSelect }: RefOptionProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      className={cx(styles.option, selected && styles.selected)}
      onClick={onSelect}
    >
      <span className={styles.icon}>{icon}</span>
      <span className={styles.text}>
        <span className={cx(styles.label, mono && 'mono')}>{label}</span>
        {description && <span className={styles.description}>{description}</span>}
      </span>
      {badge && <Badge tone="info">{badge}</Badge>}
      {selected && <Check size={18} aria-hidden />}
    </button>
  );
}
