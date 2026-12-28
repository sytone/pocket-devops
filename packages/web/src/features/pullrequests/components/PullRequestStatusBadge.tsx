import { Badge } from '@/ui';
import type { PullRequestSummary } from '@pocket/shared';
import { pullRequestState, statePresentation } from '../model/status';

interface PullRequestStatusBadgeProps {
  pr: Pick<PullRequestSummary, 'status' | 'isDraft'>;
  solid?: boolean;
}

/** Active / Draft / Completed / Abandoned, always with icon and text. */
export function PullRequestStatusBadge({ pr, solid }: PullRequestStatusBadgeProps) {
  const { label, tone, icon: Icon } = statePresentation(pullRequestState(pr));
  return (
    <Badge tone={tone} solid={solid} icon={<Icon aria-hidden />}>
      {label}
    </Badge>
  );
}
