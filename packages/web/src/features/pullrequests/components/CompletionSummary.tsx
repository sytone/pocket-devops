import type { PullRequestDetail } from '@pocket/shared';
import { Field, FieldGrid, RelativeTime, Section } from '@/ui';
import { mergeStrategyLabel } from '../model/payloads';
import styles from './CompletionSummary.module.css';

const yesNo = (value: boolean): string => (value ? 'Yes' : 'No');

/** How this pull request will merge (or did merge). Absent options mean nothing has been chosen yet. */
export function CompletionSummary({ pr }: { pr: PullRequestDetail }) {
  const options = pr.completionOptions;
  const completed = pr.status === 'completed';
  if (!options && !completed && !pr.autoCompleteSetBy) return null;

  return (
    <Section title={completed ? 'Completion' : 'Completion options'}>
      <FieldGrid>
        {completed && pr.completedBy && (
          <Field label="Completed by">
            {pr.completedBy.displayName}
            {pr.closedDate && (
              <>
                {' '}
                <span className={styles.muted}>
                  <RelativeTime value={pr.closedDate} />
                </span>
              </>
            )}
          </Field>
        )}
        {completed && pr.lastMergeCommitId && (
          <Field label="Merge commit">
            <code className={styles.sha}>{pr.lastMergeCommitId.slice(0, 8)}</code>
          </Field>
        )}
        {pr.status === 'active' && (
          <Field label="Auto-complete">
            {pr.hasAutoComplete
              ? `On${pr.autoCompleteSetBy ? `, set by ${pr.autoCompleteSetBy.displayName}` : ''}`
              : 'Off'}
          </Field>
        )}
        {options && <Field label="Merge type">{mergeStrategyLabel(options.mergeStrategy)}</Field>}
        {options && <Field label="Delete source branch">{yesNo(options.deleteSourceBranch)}</Field>}
        {options && <Field label="Complete work items">{yesNo(options.transitionWorkItems)}</Field>}
        {options?.bypassPolicy && <Field label="Policies">Bypassed</Field>}
      </FieldGrid>
    </Section>
  );
}
