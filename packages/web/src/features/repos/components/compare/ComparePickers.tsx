import { ArrowUpDown } from 'lucide-react';
import { useState } from 'react';
import { IconButton } from '@/ui';
import { swapRefs, type CompareRefs } from '../../lib/compare';
import type { RefSelection } from '../../lib/version';
import { RefChip } from '../RefChip';
import { RefPickerSheet } from '../RefPickerSheet';
import styles from './ComparePickers.module.css';

interface ComparePickersProps {
  repo: string;
  defaultBranch: string;
  refs: CompareRefs;
  onChange: (refs: CompareRefs) => void;
}

type Side = 'base' | 'target';

// Matches nothing, so the picker shows no check mark while the compare side is still empty.
const NOTHING: RefSelection = { kind: 'branch', name: '' };
const PICKER_KINDS = ['branch'] as const;
const SIDES: readonly Side[] = ['base', 'target'];

/** The two ends of a comparison, each opening the ref picker, plus a swap button. */
export function ComparePickers({ repo, defaultBranch, refs, onChange }: ComparePickersProps) {
  const [picking, setPicking] = useState<Side | undefined>();
  const close = () => setPicking(undefined);

  return (
    <>
      <div className={styles.grid}>
        <RefChip
          className={styles.chip}
          caption="Base"
          selection={refs.base}
          defaultBranch={defaultBranch}
          onClick={() => setPicking('base')}
        />
        <RefChip
          className={styles.chip}
          caption="Compare"
          selection={refs.target}
          placeholder="Choose a branch"
          onClick={() => setPicking('target')}
        />
        <IconButton
          className={styles.swap}
          label="Swap base and compare"
          disabled={!refs.base || !refs.target}
          onClick={() => onChange(swapRefs(refs))}
        >
          <ArrowUpDown size={20} />
        </IconButton>
      </div>
      {SIDES.map((side) => (
        <RefPickerSheet
          key={side}
          open={picking === side}
          onClose={close}
          repo={repo}
          title={side === 'base' ? 'Choose the base' : 'Choose what to compare'}
          value={refs[side] ?? NOTHING}
          defaultBranch={defaultBranch}
          kinds={PICKER_KINDS}
          onSelect={(selection) => onChange({ ...refs, [side]: selection })}
        />
      ))}
    </>
  );
}
