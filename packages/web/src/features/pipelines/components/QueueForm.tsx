import { ChevronDown, GitBranch, Workflow } from 'lucide-react';
import { useState } from 'react';
import { Group, ListRow } from '@/ui';
import { usePipeline } from '../api';
import type { QueueDraftState } from '../hooks/useQueueDraft';
import { blockedReason, folderLabel, pausedNotice } from '../model/pipelines';
import { draftCounts } from '../model/queue';
import { KeyValueEditor } from './KeyValueEditor';
import { Notice } from './Notice';
import styles from './QueueForm.module.css';

export type QueuePicker = 'pipeline' | 'branch';

interface QueueFormProps {
  state: QueueDraftState;
  lockPipeline: boolean;
  notice?: string;
  onPick: (picker: QueuePicker) => void;
}

/** First step of queueing: what to run, on which branch, with which overrides. */
export function QueueForm({ state, lockPipeline, notice, onPick }: QueueFormProps) {
  const { draft } = state;
  const pipeline = usePipeline(draft.definitionId).data;
  const counts = draftCounts(draft);
  const [advancedOpen, setAdvancedOpen] = useState(counts.parameters + counts.variables > 0);
  const blocked = pipeline ? blockedReason(pipeline) : undefined;
  const paused = pipeline ? pausedNotice(pipeline) : undefined;
  const defaultBranch = pipeline?.defaultBranch;

  return (
    <div className={styles.form}>
      {notice && <Notice>{notice}</Notice>}

      <Group>
        <ListRow
          title="Pipeline"
          subtitle={pipeline ? pipeline.name : 'Choose a pipeline'}
          meta={pipeline && folderLabel(pipeline.folder)}
          leading={<Workflow size={20} aria-hidden />}
          onClick={lockPipeline ? undefined : () => onPick('pipeline')}
          plain={lockPipeline}
        />
        <ListRow
          title="Branch"
          subtitle={
            <span className="mono">
              {draft.branch ?? (defaultBranch ? `${defaultBranch} (default)` : 'Default branch')}
            </span>
          }
          leading={<GitBranch size={20} aria-hidden />}
          onClick={draft.definitionId === undefined ? undefined : () => onPick('branch')}
        />
      </Group>

      {blocked && <Notice tone="danger">{blocked}</Notice>}
      {paused && (
        <Notice tone="warning" title="Paused pipeline">
          {paused}
        </Notice>
      )}

      <button
        type="button"
        className={styles.disclosure}
        aria-expanded={advancedOpen}
        onClick={() => setAdvancedOpen((open) => !open)}
      >
        <span>
          Parameters and variables
          {counts.parameters + counts.variables > 0 && (
            <span className={styles.count}>{counts.parameters + counts.variables}</span>
          )}
        </span>
        <ChevronDown size={18} className={styles.chevron} data-open={advancedOpen} aria-hidden />
      </button>

      {advancedOpen && (
        <div className={styles.advanced}>
          <KeyValueEditor
            title="Parameters"
            hint="Runtime parameters declared by the pipeline. Names must match exactly."
            rows={draft.parameters}
            errors={state.parameterErrors}
            onChange={state.setParameters}
            addLabel="Add parameter"
            namePlaceholder="Parameter name"
          />
          <KeyValueEditor
            title="Variables"
            hint="Variables set for this run only. The pipeline must allow them to be set at queue time."
            rows={draft.variables}
            errors={state.variableErrors}
            onChange={state.setVariables}
            addLabel="Add variable"
            namePlaceholder="Variable name"
          />
        </div>
      )}
    </div>
  );
}
