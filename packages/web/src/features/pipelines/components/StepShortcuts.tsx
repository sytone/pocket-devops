import { Group, ListRow, Section } from '@/ui';
import { formatDuration } from '@/lib/format';
import type { StepRef } from '../model/issues';
import { logPath } from '../model/links';
import { StatusIcon } from './StatusIcon';

interface StepShortcutsProps {
  runId: number;
  title: string;
  steps: StepRef[];
  /** Shows how long each step took, for the "slowest steps" list. */
  showDuration?: boolean;
}

/** A short list of steps worth opening: the ones that failed, or the ones that took the longest. */
export function StepShortcuts({ runId, title, steps, showDuration }: StepShortcutsProps) {
  if (steps.length === 0) return null;
  return (
    <Section title={title} count={steps.length}>
      <Group>
        {steps.map(({ node, logId }) => (
          <ListRow
            key={node.id}
            to={logPath(runId, logId)}
            leading={<StatusIcon status={node.status} size={20} />}
            title={node.name}
            subtitle={
              showDuration && node.durationMs !== undefined
                ? formatDuration(node.durationMs)
                : undefined
            }
          />
        ))}
      </Group>
    </Section>
  );
}
