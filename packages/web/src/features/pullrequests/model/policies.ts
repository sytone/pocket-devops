import {
  CircleAlert,
  CircleCheck,
  CircleSlash,
  CircleX,
  Clock,
  Hourglass,
  type LucideIcon,
} from 'lucide-react';
import type { PolicyEvaluation, PolicyStatus, Tone } from '@pocket/shared';

export interface PolicyPresentation {
  label: string;
  tone: Tone;
  icon: LucideIcon;
  /** Work is under way: animate gently. */
  pulse: boolean;
}

const PRESENTATION: Record<PolicyStatus, PolicyPresentation> = {
  approved: { label: 'Passed', tone: 'success', icon: CircleCheck, pulse: false },
  rejected: { label: 'Failed', tone: 'danger', icon: CircleX, pulse: false },
  broken: { label: 'Broken', tone: 'danger', icon: CircleAlert, pulse: false },
  running: { label: 'Running', tone: 'running', icon: Hourglass, pulse: true },
  queued: { label: 'Waiting', tone: 'warning', icon: Clock, pulse: false },
  notApplicable: { label: 'Not applicable', tone: 'neutral', icon: CircleSlash, pulse: false },
};

export const policyPresentation = (status: PolicyStatus): PolicyPresentation =>
  PRESENTATION[status] ?? PRESENTATION.notApplicable;

export type PolicyGroupKey = 'failed' | 'pending' | 'passed' | 'notApplicable';

const GROUP_OF: Record<PolicyStatus, PolicyGroupKey> = {
  rejected: 'failed',
  broken: 'failed',
  running: 'pending',
  queued: 'pending',
  approved: 'passed',
  notApplicable: 'notApplicable',
};

const GROUP_TITLES: Record<PolicyGroupKey, string> = {
  failed: 'Needs attention',
  pending: 'Running or waiting',
  passed: 'Passed',
  notApplicable: 'Not applicable',
};

export interface PolicyGroup {
  key: PolicyGroupKey;
  title: string;
  policies: PolicyEvaluation[];
}

const GROUP_ORDER: readonly PolicyGroupKey[] = ['failed', 'pending', 'passed', 'notApplicable'];

/** Required policies come before optional ones inside a group; ties keep the server order. */
const byRequiredFirst = (a: PolicyEvaluation, b: PolicyEvaluation): number =>
  Number(b.isBlocking) - Number(a.isBlocking);

/** Disabled policies never apply to the pull request, so they are dropped. Empty groups are omitted. */
export function groupPolicies(policies: readonly PolicyEvaluation[]): PolicyGroup[] {
  const enabled = policies.filter((policy) => policy.isEnabled);
  return GROUP_ORDER.map((key) => ({
    key,
    title: GROUP_TITLES[key],
    policies: enabled.filter((policy) => GROUP_OF[policy.status] === key).sort(byRequiredFirst),
  })).filter((group) => group.policies.length > 0);
}

/** Required policies that have not passed yet: these stop the pull request from completing. */
export function blockingPolicies(
  policies: readonly PolicyEvaluation[] | undefined,
): PolicyEvaluation[] {
  return (policies ?? []).filter(
    (policy) =>
      policy.isEnabled &&
      policy.isBlocking &&
      policy.status !== 'approved' &&
      policy.status !== 'notApplicable',
  );
}

export const failedPolicies = (policies: readonly PolicyEvaluation[]): PolicyEvaluation[] =>
  policies.filter((policy) => policy.isEnabled && GROUP_OF[policy.status] === 'failed');

/** Something is still being evaluated, so the answer may change without any user action. */
export const hasPendingPolicies = (policies: readonly PolicyEvaluation[] | undefined): boolean =>
  (policies ?? []).some((policy) => policy.isEnabled && GROUP_OF[policy.status] === 'pending');

export interface PolicyCounts {
  failed: number;
  pending: number;
  passed: number;
  notApplicable: number;
  /** Required policies that have not passed. */
  blocking: number;
}

export function countPolicies(policies: readonly PolicyEvaluation[]): PolicyCounts {
  const counts: PolicyCounts = { failed: 0, pending: 0, passed: 0, notApplicable: 0, blocking: 0 };
  for (const policy of policies) {
    if (!policy.isEnabled) continue;
    counts[GROUP_OF[policy.status]]++;
  }
  counts.blocking = blockingPolicies(policies).length;
  return counts;
}

/** "3 required checks" style phrase used in explanations. */
export function describeBlockers(blockers: readonly PolicyEvaluation[]): string {
  const count = blockers.length;
  return `${count} required ${count === 1 ? 'check has' : 'checks have'} not passed`;
}

export interface ChecksHeadline {
  label: string;
  tone: Tone;
  icon: LucideIcon;
}

/** One sentence for the top of the Checks tab, worst news first. */
export function checksHeadline(counts: PolicyCounts): ChecksHeadline {
  if (counts.failed > 0) {
    return {
      label: `${counts.failed} ${counts.failed === 1 ? 'check needs' : 'checks need'} attention`,
      tone: 'danger',
      icon: CircleX,
    };
  }
  if (counts.pending > 0) {
    return {
      label: `${counts.pending} ${counts.pending === 1 ? 'check is' : 'checks are'} running or waiting`,
      tone: 'running',
      icon: Hourglass,
    };
  }
  if (counts.passed > 0) return { label: 'All checks passed', tone: 'success', icon: CircleCheck };
  return { label: 'No checks apply', tone: 'neutral', icon: CircleSlash };
}
