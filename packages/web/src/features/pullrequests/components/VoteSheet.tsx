import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button, Sheet } from '@/ui';
import { cx } from '@/lib/cx';
import { useVote } from '../mutations';
import { VOTE_CHOICES, voteKey, type VoteKey } from '../model/votes';
import tone from './tone.module.css';
import styles from './VoteSheet.module.css';

interface VoteSheetProps {
  open: boolean;
  onClose: () => void;
  prId: number;
  /** The signed-in user's current vote, if they have one. */
  currentVote: number | undefined;
}

function VoteForm({ onClose, prId, currentVote }: Omit<VoteSheetProps, 'open'>) {
  const current = voteKey(currentVote);
  const [selected, setSelected] = useState<VoteKey>(current);
  const vote = useVote(prId);
  // Offering "Reset vote" only makes sense when there is a vote to reset.
  const choices = VOTE_CHOICES.filter((choice) => choice.key !== 'none' || current !== 'none');
  const chosen = VOTE_CHOICES.find((choice) => choice.key === selected);
  const unchanged = selected === current;

  const submit = async () => {
    if (!chosen || unchanged) return;
    try {
      await vote.mutateAsync(chosen.value);
      onClose();
    } catch {
      // The mutation already showed the error; keep the sheet open so the user can retry.
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Your vote"
      footer={
        <Button
          variant={chosen?.key === 'rejected' ? 'danger' : 'primary'}
          block
          loading={vote.isPending}
          disabled={unchanged}
          onClick={() => void submit()}
        >
          {unchanged ? 'Choose a different vote' : (chosen?.actionLabel ?? 'Submit vote')}
        </Button>
      }
    >
      <div className={styles.choices} role="radiogroup" aria-label="Vote">
        {choices.map((choice) => {
          const Icon = choice.icon;
          const active = choice.key === selected;
          return (
            <button
              key={choice.key}
              type="button"
              role="radio"
              aria-checked={active}
              className={cx(styles.choice, active && styles.active)}
              onClick={() => setSelected(choice.key)}
            >
              <span className={cx(styles.icon, tone[choice.tone])}>
                <Icon size={22} aria-hidden />
              </span>
              <span className={styles.text}>
                <span className={styles.label}>{choice.actionLabel}</span>
                <span className={styles.description}>{choice.description}</span>
              </span>
              {active && <Check size={20} className={styles.check} aria-hidden />}
              {choice.key === current && <span className={styles.now}>Current</span>}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** Pick Approve, Approve with suggestions, Wait for author, Reject or Reset, then submit. */
export function VoteSheet({ open, ...rest }: VoteSheetProps) {
  return open ? <VoteForm {...rest} /> : null;
}
