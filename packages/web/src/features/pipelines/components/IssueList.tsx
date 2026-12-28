import { CircleX, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Group, Section } from '@/ui';
import { cx } from '@/lib/cx';
import type { RolledIssue } from '../model/issues';
import { logPath } from '../model/links';
import styles from './IssueList.module.css';

const COLLAPSED_COUNT = 5;

function IssueRow({ runId, issue }: { runId: number; issue: RolledIssue }) {
  const Icon = issue.type === 'error' ? CircleX : TriangleAlert;
  const content = (
    <>
      <Icon
        size={18}
        role="img"
        className={cx(styles.icon, issue.type === 'error' ? styles.error : styles.warning)}
        aria-label={issue.type === 'error' ? 'Error' : 'Warning'}
      />
      <span className={styles.text}>
        <span className={styles.message}>{issue.message}</span>
        <span className={cx(styles.where, 'truncate')}>
          {[issue.context, issue.nodeName].filter(Boolean).join(' › ')}
        </span>
      </span>
    </>
  );
  return issue.logId === undefined ? (
    <div className={styles.row}>{content}</div>
  ) : (
    <Link to={logPath(runId, issue.logId)} className={cx(styles.row, styles.link)}>
      {content}
    </Link>
  );
}

interface IssueGroupProps {
  runId: number;
  title: string;
  issues: RolledIssue[];
}

/** Errors or warnings of a run. Long lists show the first few and expand on request. */
export function IssueList({ runId, title, issues }: IssueGroupProps) {
  const [expanded, setExpanded] = useState(false);
  if (issues.length === 0) return null;
  const shown = expanded ? issues : issues.slice(0, COLLAPSED_COUNT);
  const hidden = issues.length - shown.length;
  return (
    <Section title={title} count={issues.length}>
      <Group>
        {shown.map((issue) => (
          <IssueRow key={issue.key} runId={runId} issue={issue} />
        ))}
      </Group>
      {hidden > 0 && (
        <Button variant="ghost" size="sm" block onClick={() => setExpanded(true)}>
          Show all {issues.length}
        </Button>
      )}
    </Section>
  );
}
