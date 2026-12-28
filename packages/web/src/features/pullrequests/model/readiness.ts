import {
  CheckCheck,
  CircleAlert,
  CircleCheck,
  GitPullRequestDraft,
  Hourglass,
  MessageSquare,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { PolicyEvaluation, PullRequestDetail, PullRequestThread, Tone } from '@pocket/shared';
import { blockingPolicies, failedPolicies } from './policies';
import { mergePresentation } from './status';
import { countThreads } from './threads';
import { tallyReviewers } from './votes';
import { pluralize } from '@/lib/format';

export type ReadinessTarget = 'checks' | 'comments';

export interface ReadinessItem {
  key: string;
  tone: Tone;
  icon: LucideIcon;
  label: string;
  /** Tab that explains this item in detail. */
  target?: ReadinessTarget;
}

export interface Readiness {
  tone: Tone;
  icon: LucideIcon;
  title: string;
  items: ReadinessItem[];
}

function reviewItems(pr: PullRequestDetail): ReadinessItem[] {
  const tally = tallyReviewers(pr.reviewers);
  if (tally.rejected > 0)
    return [{ key: 'review', tone: 'danger', icon: Users, label: 'A reviewer rejected this' }];
  if (tally.waiting > 0)
    return [
      {
        key: 'review',
        tone: 'warning',
        icon: Users,
        label: 'A reviewer is waiting for the author',
      },
    ];
  const approvals = tally.approved + tally.suggestions;
  if (approvals > 0)
    return [
      { key: 'review', tone: 'success', icon: Users, label: pluralize(approvals, 'approval') },
    ];
  if (tally.total > 0 || tally.groups > 0)
    return [{ key: 'review', tone: 'neutral', icon: Users, label: 'No approvals yet' }];
  return [];
}

function policyItems(policies: readonly PolicyEvaluation[]): ReadinessItem[] {
  const items: ReadinessItem[] = [];
  const failed = failedPolicies(policies).length;
  const waiting = blockingPolicies(policies).filter(
    (policy) => policy.status === 'running' || policy.status === 'queued',
  ).length;
  if (failed > 0) {
    items.push({
      key: 'failed',
      tone: 'danger',
      icon: ShieldCheck,
      label: `${pluralize(failed, 'check')} failed`,
      target: 'checks',
    });
  }
  if (waiting > 0) {
    items.push({
      key: 'waiting',
      tone: 'running',
      icon: Hourglass,
      label: `${pluralize(waiting, 'required check')} running or waiting`,
      target: 'checks',
    });
  }
  if (failed === 0 && waiting === 0 && policies.some((policy) => policy.isEnabled)) {
    items.push({
      key: 'checks',
      tone: 'success',
      icon: ShieldCheck,
      label: 'Required checks passed',
      target: 'checks',
    });
  }
  return items;
}

function threadItems(threads: readonly PullRequestThread[]): ReadinessItem[] {
  const counts = countThreads(threads);
  if (counts.active > 0) {
    return [
      {
        key: 'threads',
        tone: 'warning',
        icon: MessageSquare,
        label: `${pluralize(counts.active, 'unresolved comment')}`,
        target: 'comments',
      },
    ];
  }
  if (counts.all > 0) {
    return [
      {
        key: 'threads',
        tone: 'success',
        icon: CheckCheck,
        label: 'All comments resolved',
        target: 'comments',
      },
    ];
  }
  return [];
}

/** A short list of what stands between an active pull request and completion. Absent data is simply skipped. */
export function assessReadiness(
  pr: PullRequestDetail,
  policies?: readonly PolicyEvaluation[],
  threads?: readonly PullRequestThread[],
): Readiness | undefined {
  if (pr.status !== 'active') return undefined;

  const items: ReadinessItem[] = [];
  if (pr.isDraft) {
    items.push({
      key: 'draft',
      tone: 'warning',
      icon: GitPullRequestDraft,
      label: 'Draft: publish it when it is ready for review',
    });
  }
  const merge = mergePresentation(pr.mergeStatus);
  if (merge && pr.mergeStatus !== 'rejectedByPolicy') {
    items.push({ key: 'merge', tone: merge.tone, icon: merge.icon, label: merge.label });
  }
  items.push(...reviewItems(pr));
  if (policies) items.push(...policyItems(policies));
  if (threads) items.push(...threadItems(threads));

  if (items.some((item) => item.tone === 'danger')) {
    return { tone: 'danger', icon: CircleAlert, title: 'Needs attention', items };
  }
  if (items.some((item) => item.tone === 'warning' || item.tone === 'running')) {
    return { tone: 'warning', icon: Hourglass, title: 'Not ready to complete', items };
  }
  return { tone: 'success', icon: CircleCheck, title: 'Ready to complete', items };
}
