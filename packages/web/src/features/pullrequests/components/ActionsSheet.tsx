import { Group, ListRow, Sheet } from '@/ui';
import { cx } from '@/lib/cx';
import type { PullRequestAction } from '../model/actions';
import type { MenuItem } from '../model/actionMenu';
import tone from './tone.module.css';
import styles from './ActionsSheet.module.css';

interface ActionsSheetProps {
  open: boolean;
  items: readonly MenuItem[];
  onPick: (action: PullRequestAction) => void;
  onClose: () => void;
}

/** The less common things you can do with a pull request. Rows that cannot run yet say why. */
export function ActionsSheet({ open, items, onPick, onClose }: ActionsSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="More actions">
      <Group>
        {items.map(({ entry, blockedReason }) => {
          const Icon = entry.icon;
          return (
            <ListRow
              key={entry.action}
              leading={
                <Icon size={20} className={entry.danger ? tone.danger : undefined} aria-hidden />
              }
              title={<span className={cx(entry.danger && tone.danger)}>{entry.label}</span>}
              subtitle={
                blockedReason ? (
                  <span className={styles.blocked}>{blockedReason}</span>
                ) : (
                  entry.description
                )
              }
              plain
              onClick={() => onPick(entry.action)}
            />
          );
        })}
      </Group>
    </Sheet>
  );
}
