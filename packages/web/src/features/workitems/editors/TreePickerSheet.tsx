import { Check, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ClassificationNode } from '@pocket/shared';
import { cx } from '@/lib/cx';
import { ErrorState, SearchField, Sheet, Spinner } from '@/ui';
import { ancestorPaths, flattenTree } from '../model/classification';
import styles from './TreePickerSheet.module.css';

interface Props {
  title: string;
  root: ClassificationNode | undefined;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Path of the current choice. */
  value?: string;
  onSelect: (path: string) => void;
  onClose: () => void;
}

/** Searchable, collapsible tree of areas or iterations. Tapping a name chooses it; the arrow opens its children. */
export function TreePickerSheet(props: Props) {
  return (
    <Sheet open onClose={props.onClose} title={props.title} tall>
      <TreeBody {...props} />
    </Sheet>
  );
}

const same = (a: string | undefined, b: string) => a?.toLowerCase() === b.toLowerCase();

function TreeBody({ root, loading, error, onRetry, value, onSelect, onClose }: Props) {
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set([...(root ? [root.path] : []), ...(value ? ancestorPaths(value) : [])]),
  );
  const rows = useMemo(() => flattenTree(root, expanded, filter), [root, expanded, filter]);

  if (error && !root) return <ErrorState error={error} onRetry={onRetry} />;
  if (loading || !root) return <Spinner label="Loading" />;

  const toggle = (path: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  return (
    <>
      <SearchField
        value={filter}
        onChange={setFilter}
        placeholder="Filter by name"
        label="Filter"
        debounceMs={0}
      />
      <div className={styles.list} role="tree" aria-label="Choices">
        {rows.map(({ node, depth, expandable, expanded: open, location }) => {
          const selected = same(value, node.path);
          return (
            <div
              key={node.path}
              role="treeitem"
              aria-level={depth + 1}
              aria-selected={selected}
              aria-expanded={expandable ? open : undefined}
              className={cx(styles.row, selected && styles.selected)}
              style={{ paddingLeft: `calc(${depth} * var(--s-4))` }}
            >
              {expandable ? (
                <button
                  type="button"
                  className={styles.toggle}
                  aria-label={`${open ? 'Collapse' : 'Expand'} ${node.name}`}
                  onClick={() => toggle(node.path)}
                >
                  <ChevronRight
                    size={18}
                    className={cx(styles.caret, open && styles.open)}
                    aria-hidden
                  />
                </button>
              ) : (
                <span className={styles.toggle} aria-hidden />
              )}
              <button
                type="button"
                className={styles.choice}
                onClick={() => {
                  onSelect(node.path);
                  onClose();
                }}
              >
                <span className={styles.text}>
                  <span className={styles.name}>{node.name}</span>
                  {location && <span className={styles.location}>{location}</span>}
                </span>
                {selected && <Check size={18} aria-hidden />}
              </button>
            </div>
          );
        })}
        {rows.length === 0 && <p className={styles.empty}>Nothing matches “{filter.trim()}”.</p>}
      </div>
    </>
  );
}
