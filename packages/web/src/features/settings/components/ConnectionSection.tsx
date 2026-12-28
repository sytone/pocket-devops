import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DatabaseZap, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '@/api/client';
import { useHealth } from '@/api/meta';
import { Badge, Button, Group, ListRow, Section, useToast } from '@/ui';
import { RelativeTime } from '@/ui/RelativeTime';
import styles from './ConnectionSection.module.css';

/** Shows whether the server can currently reach Azure DevOps with the Azure CLI sign-in. */
export function ConnectionSection() {
  const health = useHealth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const auth = health.data?.auth;
  // People, pictures, projects, teams and process data are cached on the PC for hours; this forgets them.
  const refreshSaved = useMutation({
    mutationFn: () => api.post<void>('/api/cache/refresh'),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      toast.success('Saved details refreshed');
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Could not refresh saved details.'),
  });

  let status = <Badge tone="neutral">Checking</Badge>;
  if (health.isError) status = <Badge tone="danger">Server unreachable</Badge>;
  else if (auth) {
    status = auth.ok ? (
      <Badge tone="success" icon={<ShieldCheck size={14} />}>
        Connected
      </Badge>
    ) : (
      <Badge tone="danger" icon={<ShieldAlert size={14} />}>
        Needs sign-in
      </Badge>
    );
  }

  return (
    <Section title="Connection">
      <Group>
        <ListRow
          plain
          title="Azure DevOps"
          subtitle={
            auth?.user
              ? `Signed in as ${auth.user}`
              : health.data
                ? health.data.organization
                : undefined
          }
          trailing={status}
        />
        {auth?.ok && auth.expiresOn && (
          <ListRow plain title="Token renews" subtitle={<RelativeTime value={auth.expiresOn} />} />
        )}
        {auth && !auth.ok && (
          <div className={styles.problem} role="alert">
            <p>{auth.error ?? 'The server could not get an Azure DevOps token.'}</p>
            {auth.hint && <code className={styles.hint}>{auth.hint}</code>}
          </div>
        )}
        <div className={styles.actions}>
          <Button
            size="sm"
            icon={<RefreshCw size={16} />}
            loading={health.isFetching}
            onClick={() => {
              void queryClient.invalidateQueries({ queryKey: ['health'] });
            }}
          >
            Check again
          </Button>
          <Button
            size="sm"
            icon={<DatabaseZap size={16} />}
            loading={refreshSaved.isPending}
            onClick={() => refreshSaved.mutate()}
          >
            Refresh saved details
          </Button>
        </div>
      </Group>
    </Section>
  );
}
