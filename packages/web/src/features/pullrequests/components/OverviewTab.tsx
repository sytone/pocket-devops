import type { UseQueryResult } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import type { PolicyEvaluation, PullRequestDetail, PullRequestThread } from '@pocket/shared';
import { useProject } from '@/app/ProjectProvider';
import { Badge, Markdown, Section } from '@/ui';
import { assessReadiness, type ReadinessTarget } from '../model/readiness';
import { CompletionSummary } from './CompletionSummary';
import { DescriptionAction } from './DescriptionAction';
import { LinkedWorkItems } from './LinkedWorkItems';
import { PolicySummary } from './PolicySummary';
import { ReadinessCard } from './ReadinessCard';
import { ReviewerList } from './ReviewerList';
import styles from './OverviewTab.module.css';

interface OverviewTabProps {
  pr: PullRequestDetail;
  policies: UseQueryResult<PolicyEvaluation[]>;
  threads: UseQueryResult<PullRequestThread[]>;
  currentUserId?: string;
  onOpenTab: (tab: ReadinessTarget) => void;
}

/** What the pull request is, who reviews it, and whether it can merge. */
export function OverviewTab({ pr, policies, threads, currentUserId, onOpenTab }: OverviewTabProps) {
  const readiness = assessReadiness(pr, policies.data, threads.data);
  const { project } = useProject();

  return (
    <div className={styles.stack}>
      {readiness && <ReadinessCard readiness={readiness} onOpen={onOpenTab} />}

      {pr.mergeFailureMessage && (
        <p className={styles.failure} role="alert">
          <TriangleAlert size={16} aria-hidden />
          <span>{pr.mergeFailureMessage}</span>
        </p>
      )}

      <Section
        title="Description"
        action={<DescriptionAction key={`${project}:${pr.id}`} pr={pr} />}
      >
        {pr.description?.trim() ? (
          <div className={styles.card}>
            <Markdown source={pr.description} />
          </div>
        ) : (
          <p className={styles.empty}>No description.</p>
        )}
      </Section>

      <Section title="Reviewers" count={pr.reviewers.length}>
        {pr.reviewers.length > 0 ? (
          <ReviewerList reviewers={pr.reviewers} currentUserId={currentUserId} />
        ) : (
          <p className={styles.empty}>No reviewers have been added.</p>
        )}
      </Section>

      <LinkedWorkItems items={pr.workItems} />

      {pr.labels.length > 0 && (
        <Section title="Labels" count={pr.labels.length}>
          <div className={styles.labels}>
            {pr.labels.map((label) => (
              <Badge key={label} tone="neutral">
                {label}
              </Badge>
            ))}
          </div>
        </Section>
      )}

      {pr.status !== 'abandoned' && (
        <PolicySummary query={policies} onOpenAll={() => onOpenTab('checks')} />
      )}

      <CompletionSummary pr={pr} />
    </div>
  );
}
