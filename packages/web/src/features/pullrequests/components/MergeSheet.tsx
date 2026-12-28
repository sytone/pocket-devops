import { useState } from 'react';
import { GitMerge, TriangleAlert } from 'lucide-react';
import type { PullRequestDetail } from '@pocket/shared';
import { Button, SelectField, Sheet, Toggle } from '@/ui';
import { useAction } from '../mutations';
import {
  defaultCompletionChoices,
  MERGE_STRATEGIES,
  type CompletionChoices,
  type MergeStrategy,
} from '../model/payloads';
import { shortBranch } from '../model/paths';
import styles from './MergeSheet.module.css';

export type MergeMode = 'complete' | 'autoComplete';

interface MergeSheetProps {
  open: boolean;
  mode: MergeMode;
  pr: PullRequestDetail;
  /** Why completing is not possible right now; the confirm button stays disabled and this is shown. */
  blockedReason?: string;
  onClose: () => void;
}

const COPY: Record<MergeMode, { title: string; confirm: string; intro: string }> = {
  complete: {
    title: 'Complete pull request',
    confirm: 'Complete merge',
    intro: 'Merges the source branch into the target branch now.',
  },
  autoComplete: {
    title: 'Set auto-complete',
    confirm: 'Set auto-complete',
    intro: 'Merges automatically as soon as every required check passes and nothing blocks it.',
  },
};

function MergeForm({ mode, pr, blockedReason, onClose }: Omit<MergeSheetProps, 'open'>) {
  const [choices, setChoices] = useState<CompletionChoices>(() => defaultCompletionChoices(pr));
  const action = useAction(pr.id);
  const copy = COPY[mode];
  const strategy = MERGE_STRATEGIES.find((option) => option.value === choices.mergeStrategy);
  const source = shortBranch(pr.sourceBranch);
  const target = shortBranch(pr.targetBranch);

  const submit = async () => {
    try {
      await action.mutateAsync({
        action: mode === 'complete' ? 'complete' : 'setAutoComplete',
        choices,
      });
      onClose();
    } catch {
      // The mutation already showed the error; keep the sheet open so the user can adjust and retry.
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={copy.title}
      footer={
        <Button
          variant="primary"
          block
          icon={<GitMerge size={18} />}
          loading={action.isPending}
          disabled={Boolean(blockedReason)}
          onClick={() => void submit()}
        >
          {copy.confirm}
        </Button>
      }
    >
      <div className={styles.form}>
        <p className={styles.intro}>
          <code>{source}</code> into <code>{target}</code>. {copy.intro}
        </p>
        {blockedReason && (
          <div className={styles.blocked} role="alert">
            <TriangleAlert size={18} aria-hidden />
            <p>{blockedReason}</p>
          </div>
        )}
        <SelectField
          label="Merge type"
          hint={strategy?.description}
          value={choices.mergeStrategy}
          onChange={(event) =>
            setChoices({ ...choices, mergeStrategy: event.target.value as MergeStrategy })
          }
        >
          {MERGE_STRATEGIES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        <Toggle
          label="Delete source branch"
          description={`Removes ${source} after the merge.`}
          checked={choices.deleteSourceBranch}
          onChange={(deleteSourceBranch) => setChoices({ ...choices, deleteSourceBranch })}
        />
        {pr.workItems.length > 0 && (
          <Toggle
            label="Complete linked work items"
            description="Moves linked work items to their done state."
            checked={choices.transitionWorkItems}
            onChange={(transitionWorkItems) => setChoices({ ...choices, transitionWorkItems })}
          />
        )}
      </div>
    </Sheet>
  );
}

/** Merge options for completing now or for auto-complete. Starts from what the pull request already has set. */
export function MergeSheet({ open, ...rest }: MergeSheetProps) {
  return open ? <MergeForm {...rest} /> : null;
}
