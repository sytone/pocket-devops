import { Badge, ListRow } from '@/ui';
import { routes } from '@/lib/routes';
import type { PolicyEvaluation } from '@pocket/shared';
import { policyPresentation } from '../model/policies';
import { ToneIcon } from './ToneIcon';
import styles from './PolicyRow.module.css';

/** One policy evaluation: what it is, whether it must pass, where it stands, and the build behind it. */
export function PolicyRow({ policy }: { policy: PolicyEvaluation }) {
  const { label, tone, icon, pulse } = policyPresentation(policy.status);
  const Icon = icon;

  return (
    <ListRow
      wrap
      leading={<ToneIcon icon={icon} tone={tone} pulse={pulse} />}
      title={policy.name}
      subtitle={
        policy.message ? <span className={styles.message}>{policy.message}</span> : undefined
      }
      meta={
        <Badge tone={policy.isBlocking ? 'warning' : 'neutral'}>
          {policy.isBlocking ? 'Required' : 'Optional'}
        </Badge>
      }
      trailing={
        <Badge tone={tone} icon={<Icon aria-hidden />}>
          {label}
        </Badge>
      }
      to={policy.buildId ? routes.run(policy.buildId) : undefined}
    />
  );
}
