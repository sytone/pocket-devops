import { FlaskConical } from 'lucide-react';
import type { TestRunSummary } from '@pocket/shared';
import { Badge, EmptyState, ErrorState, Group, ListRow, ListSkeleton, Section } from '@/ui';
import { formatCount } from '@/lib/format';
import { useTests } from '../api';
import { hasTestFailures } from '../model/testResults';
import { TestSummaryBar } from './TestSummaryBar';

function TestRunRow({ run }: { run: TestRunSummary }) {
  const failed = hasTestFailures(run);
  return (
    <ListRow
      wrap
      href={run.webUrl}
      leading={<FlaskConical size={20} aria-hidden />}
      title={run.name}
      subtitle={`${formatCount(run.totalTests)} tests · ${formatCount(run.passedTests)} passed${run.otherTests > 0 ? ` · ${formatCount(run.otherTests)} other` : ''}`}
      trailing={
        failed ? (
          <Badge tone="danger">{formatCount(run.failedTests)} failed</Badge>
        ) : (
          <Badge tone="success">All passed</Badge>
        )
      }
    />
  );
}

/** Test totals for the run, then the individual test runs that produced them. */
export function TestsTab({ runId, active }: { runId: number; active: boolean }) {
  const tests = useTests(runId, active);
  if (tests.isPending) return <ListSkeleton rows={3} />;
  if (!tests.data) return <ErrorState error={tests.error} onRetry={() => void tests.refetch()} />;

  const { data } = tests;
  if (data.totalTests === 0 && data.runs.length === 0) {
    return (
      <EmptyState
        icon={<FlaskConical size={28} />}
        title="No test results"
        description={
          active
            ? 'Test results appear here once a test step has published them.'
            : 'This run did not publish any test results.'
        }
      />
    );
  }
  return (
    <>
      <TestSummaryBar counts={data} />
      {data.runs.length > 0 && (
        <Section title="Test runs" count={data.runs.length}>
          <Group>
            {data.runs.map((run) => (
              <TestRunRow key={run.id} run={run} />
            ))}
          </Group>
        </Section>
      )}
    </>
  );
}
