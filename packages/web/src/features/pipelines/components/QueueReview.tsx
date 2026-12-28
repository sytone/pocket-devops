import { Field, FieldGrid, Group } from '@/ui';
import { usePipeline } from '../api';
import type { QueueDraft } from '../model/queue';
import { draftCounts } from '../model/queue';
import { pausedNotice } from '../model/pipelines';
import { Notice } from './Notice';
import styles from './QueueReview.module.css';

/** Second step: spell out exactly what will be queued before anything is sent. */
export function QueueReview({ draft }: { draft: QueueDraft }) {
  const pipeline = usePipeline(draft.definitionId).data;
  const counts = draftCounts(draft);
  const paused = pipeline ? pausedNotice(pipeline) : undefined;
  const branch = draft.branch ?? pipeline?.defaultBranch;

  return (
    <div className={styles.review}>
      <p className={styles.lead}>
        This starts a real build in Azure DevOps. It will run on the branch below and use your
        permissions.
      </p>
      <Group className={styles.summary}>
        <FieldGrid>
          <Field label="Pipeline">{pipeline?.name ?? `#${draft.definitionId ?? '?'}`}</Field>
          <Field label="Branch">
            <span className="mono">{branch ?? 'Default branch'}</span>
            {draft.branch === undefined && branch && ' (default)'}
          </Field>
          <Field label="Parameters">
            {counts.parameters > 0 ? `${counts.parameters} set` : 'None'}
          </Field>
          <Field label="Variables">
            {counts.variables > 0 ? `${counts.variables} set` : 'None'}
          </Field>
        </FieldGrid>
      </Group>
      {paused && (
        <Notice tone="warning" title="Paused pipeline">
          {paused}
        </Notice>
      )}
    </div>
  );
}
