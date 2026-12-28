import type { UseQueryResult } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import type { PolicyEvaluation } from '@pocket/shared';
import { Group, ListRow, QueryView, Section, Skeleton } from '@/ui';
import { groupPolicies } from '../model/policies';
import { PolicyRow } from './PolicyRow';
import styles from './PolicySummary.module.css';

const PREVIEW = 4;

interface PolicySummaryProps {
  query: UseQueryResult<PolicyEvaluation[]>;
  onOpenAll: () => void;
}

/** The checks that matter most (failing first) with a way to see them all. Full detail lives in the Checks tab. */
export function PolicySummary({ query, onOpenAll }: PolicySummaryProps) {
  return (
    <QueryView
      query={query}
      skeleton={<Skeleton height={88} radius={18} />}
      isEmpty={(policies) => groupPolicies(policies).length === 0}
      empty={null}
    >
      {(policies) => {
        const ordered = groupPolicies(policies).flatMap((group) => group.policies);
        const hidden = ordered.length - PREVIEW;
        return (
          <Section title="Checks" count={ordered.length}>
            <Group>
              {ordered.slice(0, PREVIEW).map((policy) => (
                <PolicyRow key={policy.id} policy={policy} />
              ))}
              {hidden > 0 && (
                <ListRow
                  plain
                  onClick={onOpenAll}
                  title={<span className={styles.more}>See all {ordered.length} checks</span>}
                  trailing={<ChevronRight size={18} aria-hidden />}
                />
              )}
            </Group>
          </Section>
        );
      }}
    </QueryView>
  );
}
