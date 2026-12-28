import { useState } from 'react';
import { Ellipsis } from 'lucide-react';
import type { PullRequestDetail } from '@pocket/shared';
import { Button, IconButton } from '@/ui';
import type { ActionAvailabilities, PullRequestAction } from '../model/actions';
import { ACTION_MENU, overflowItems, primaryAction } from '../model/actionMenu';
import { votePresentation } from '../model/votes';
import { ActionConfirm, isSimpleAction, type SimpleAction } from './ActionConfirm';
import { ActionsSheet } from './ActionsSheet';
import { MergeSheet, type MergeMode } from './MergeSheet';
import { VoteSheet } from './VoteSheet';
import { VoteIcon } from './VoteIcon';
import styles from './ActionBar.module.css';

type Overlay =
  | { kind: 'vote' }
  | { kind: 'more' }
  | { kind: 'merge'; mode: MergeMode }
  | { kind: 'confirm'; action: SimpleAction };

interface ActionBarProps {
  pr: PullRequestDetail;
  availability: ActionAvailabilities;
}

/** Thumb-zone actions pinned to the bottom of the pull request screen: vote, the next step, and a menu for the rest. */
export function ActionBar({ pr, availability }: ActionBarProps) {
  const [overlay, setOverlay] = useState<Overlay>();
  const close = () => setOverlay(undefined);

  const primary = primaryAction(availability);
  const items = overflowItems(availability, primary);
  const myVote = votePresentation(pr.myVote);

  const choose = (action: PullRequestAction) => {
    if (action === 'complete') setOverlay({ kind: 'merge', mode: 'complete' });
    else if (action === 'setAutoComplete') setOverlay({ kind: 'merge', mode: 'autoComplete' });
    else if (isSimpleAction(action)) setOverlay({ kind: 'confirm', action });
  };

  const mergeMode = overlay?.kind === 'merge' ? overlay.mode : undefined;
  const mergeBlock =
    mergeMode === 'autoComplete'
      ? availability.setAutoComplete.blockedReason
      : availability.complete.blockedReason;

  return (
    <>
      <div className={styles.bar} role="toolbar" aria-label="Pull request actions">
        <div className={styles.inner}>
          {availability.vote.visible && (
            <Button
              variant="secondary"
              className={styles.grow}
              icon={<VoteIcon vote={pr.myVote} size={18} />}
              onClick={() => setOverlay({ kind: 'vote' })}
              aria-label={
                pr.myVote ? `Your vote: ${myVote.label}. Change vote` : 'Vote on this pull request'
              }
            >
              {pr.myVote ? myVote.label : 'Vote'}
            </Button>
          )}
          {primary && (
            <Button
              variant="primary"
              className={styles.grow}
              icon={<PrimaryIcon action={primary} />}
              onClick={() => choose(primary)}
            >
              {ACTION_MENU[primary].label.replace('…', '')}
            </Button>
          )}
          {items.length > 0 && (
            <IconButton label="More actions" onClick={() => setOverlay({ kind: 'more' })}>
              <Ellipsis size={22} />
            </IconButton>
          )}
        </div>
      </div>

      <VoteSheet
        open={overlay?.kind === 'vote'}
        onClose={close}
        prId={pr.id}
        currentVote={pr.myVote}
      />
      <ActionsSheet open={overlay?.kind === 'more'} items={items} onClose={close} onPick={choose} />
      <MergeSheet
        open={mergeMode !== undefined}
        mode={mergeMode ?? 'complete'}
        pr={pr}
        blockedReason={mergeBlock}
        onClose={close}
      />
      <ActionConfirm
        prId={pr.id}
        action={overlay?.kind === 'confirm' ? overlay.action : undefined}
        onClose={close}
      />
    </>
  );
}

function PrimaryIcon({ action }: { action: PullRequestAction }) {
  const Icon = ACTION_MENU[action].icon;
  return <Icon size={18} aria-hidden />;
}
