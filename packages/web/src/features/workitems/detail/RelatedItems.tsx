import { useMemo } from 'react';
import type { WorkItemDetail } from '@pocket/shared';
import { routes } from '@/lib/routes';
import { Group, ListRow, Section } from '@/ui';
import { ItemGroup } from '../components/ItemGroup';
import { ProgressCard } from '../components/ProgressCard';
import { WorkItemRow } from '../components/WorkItemRow';
import { hierarchyOf } from '../model/hierarchy';
import { summarizeSprint } from '../model/sprint';
import { useTypeCatalog } from '../useTypeCatalog';
import styles from './RelatedItems.module.css';

interface Props {
  item: WorkItemDetail;
  /** Opens the Links tab, where every child is listed. */
  onSeeLinks: () => void;
}

const PREVIEW = 5;

/** Parent and children at a glance, with child progress. */
export function RelatedItems({ item, onSeeLinks }: Props) {
  const catalog = useTypeCatalog();
  const { parent, children, childCount } = useMemo(
    () => hierarchyOf(item.relations),
    [item.relations],
  );
  const summary = useMemo(() => summarizeSprint(children, catalog), [children, catalog]);

  return (
    <>
      {parent ? (
        <Section title="Parent">
          <Group>
            <WorkItemRow item={parent} />
          </Group>
        </Section>
      ) : (
        item.parentId !== undefined && (
          <Section title="Parent">
            <Group>
              <ListRow title={`Work item ${item.parentId}`} to={routes.workItem(item.parentId)} />
            </Group>
          </Section>
        )
      )}

      {childCount > 0 && (
        <Section
          title="Children"
          count={childCount}
          action={
            childCount > PREVIEW && (
              <button type="button" className={styles.seeAll} onClick={onSeeLinks}>
                See all
              </button>
            )
          }
        >
          <div className={styles.stack}>
            {children.length > 0 && <ProgressCard summary={summary} label="Child progress" />}
            <ItemGroup items={children.slice(0, PREVIEW)} chunk={PREVIEW} />
          </div>
        </Section>
      )}
    </>
  );
}
