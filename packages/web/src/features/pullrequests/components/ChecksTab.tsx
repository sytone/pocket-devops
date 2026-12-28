import type { UseQueryResult } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import type { PolicyEvaluation } from '@pocket/shared';
import { EmptyState, Group, ListSkeleton, QueryView, Section } from '@/ui';
import { cx } from '@/lib/cx';
import { checksHeadline, countPolicies, groupPolicies } from '../model/policies';
import { PolicyRow } from './PolicyRow';
import { ToneIcon } from './ToneIcon';
import tones from './tone.module.css';
import styles from './ChecksTab.module.css';

/** Every policy evaluation, grouped so what needs action is on top. Read-only: re-running is done in Azure DevOps. */
export function ChecksTab({ query }: { query: UseQueryResult<PolicyEvaluation[]> }) {
  return (
    <QueryView
      query={query}
      skeleton={<ListSkeleton rows={4} />}
      isEmpty={(policies) => groupPolicies(policies).length === 0}
      empty={
        <EmptyState
          icon={<ShieldCheck size={26} />}
          title="No checks"
          description="No branch policies apply to this pull request."
        />
      }
    >
      {(policies) => {
        const headline = checksHeadline(countPolicies(policies));
        return (
          <div className={styles.stack}>
            <p className={cx(styles.headline, tones[headline.tone])} role="status">
              <ToneIcon icon={headline.icon} tone={headline.tone} />
              <span>{headline.label}</span>
            </p>
            {groupPolicies(policies).map((group) => (
              <Section key={group.key} title={group.title} count={group.policies.length}>
                <Group>
                  {group.policies.map((policy) => (
                    <PolicyRow key={policy.id} policy={policy} />
                  ))}
                </Group>
              </Section>
            ))}
          </div>
        );
      }}
    </QueryView>
  );
}
