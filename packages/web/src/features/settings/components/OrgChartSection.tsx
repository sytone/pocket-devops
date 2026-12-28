import { useEffect, useState } from 'react';
import { normalizeOrgChartRoot, ORG_CHART_ME, ORG_CHART_OFF } from '@pocket/shared';
import { useDirectoryReports, useOrgChartRoot, useRefreshDirectory } from '@/api/directory';
import {
  Button,
  Group,
  ListRow,
  Section,
  Segmented,
  TextField,
  useToast,
  type TabOption,
} from '@/ui';
import styles from './OrgChartSection.module.css';

type Mode = 'off' | 'me' | 'manager';

const MODES: readonly TabOption<Mode>[] = [
  { value: 'off', label: 'Off' },
  { value: 'me', label: 'Me' },
  { value: 'manager', label: 'A manager' },
];

const modeOf = (root: string | undefined): Mode =>
  root === undefined || root === ORG_CHART_OFF ? 'off' : root === ORG_CHART_ME ? 'me' : 'manager';

const describeRoot = (root: string | undefined): string =>
  modeOf(root) === 'off'
    ? 'off'
    : root === ORG_CHART_ME
      ? 'everyone under you'
      : `everyone under ${root}`;

/**
 * Which part of the org chart "Assign to" offers: nobody, everyone under you, or everyone under a
 * manager. Off and Me apply at once; a manager applies only when confirmed. Saved in this browser for
 * this organization and account.
 */
export function OrgChartSection() {
  const { root, setRoot } = useOrgChartRoot();
  const toast = useToast();
  const active = modeOf(root);
  const [mode, setMode] = useState<Mode>(active);
  const [manager, setManager] = useState(active === 'manager' ? (root ?? '') : '');
  const [error, setError] = useState<string>();
  useEffect(() => {
    setMode(modeOf(root));
    if (modeOf(root) === 'manager') setManager(root ?? '');
  }, [root]);

  // Only the root in use is read; an unsaved manager is never looked up.
  const reports = useDirectoryReports(root, active !== 'off');
  const refresh = useRefreshDirectory();

  const choose = (next: Mode) => {
    setMode(next);
    setError(undefined);
    if (next !== 'manager') setRoot(next === 'me' ? ORG_CHART_ME : ORG_CHART_OFF);
  };

  const apply = () => {
    const value = normalizeOrgChartRoot(manager);
    if (!value || value === ORG_CHART_OFF || value === ORG_CHART_ME) {
      setError('Enter their email address or Entra object id.');
      return;
    }
    setError(undefined);
    setRoot(value);
  };

  const pendingManager = mode === 'manager' && normalizeOrgChartRoot(manager) !== root;
  let summary: string;
  if (pendingManager) summary = `Not applied yet. Still using: ${describeRoot(root)}.`;
  else if (active === 'off') summary = 'Only you, the current assignee and the team are suggested.';
  else if (reports.isLoading || refresh.isPending) summary = 'Reading the org chart…';
  else if (reports.isError) summary = `Could not read the org chart: ${reports.error.message}`;
  else if (reports.data) {
    const top = reports.data.people[0]?.displayName ?? 'them';
    const partial =
      reports.data.unavailableBranches > 0 || reports.data.truncated ? ' (may be incomplete)' : '';
    const count = reports.data.people.length - 1;
    summary = `${count} ${count === 1 ? 'person' : 'people'} under ${top}${partial}.`;
  } else summary = `Using ${describeRoot(root)}.`;

  return (
    <Section title="Assign to">
      <Segmented
        label="Suggest people from the org chart"
        options={MODES}
        value={mode}
        onChange={choose}
      />
      {mode === 'manager' && (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <TextField
            label="Top manager"
            placeholder="name@contoso.com"
            inputMode="email"
            autoComplete="off"
            value={manager}
            error={error}
            hint="Their email address or Microsoft Entra object id."
            onChange={(event) => setManager(event.target.value)}
          />
          <Button type="submit" size="sm" variant="primary" disabled={!pendingManager}>
            Apply
          </Button>
        </form>
      )}
      <Group>
        <ListRow
          plain
          title="Org chart"
          subtitle={summary}
          trailing={
            active !== 'off' && root && !pendingManager ? (
              <Button
                size="sm"
                loading={refresh.isPending}
                onClick={() =>
                  refresh.mutate(root, {
                    onSuccess: () => toast.success('Org chart reloaded'),
                    onError: (failure) => toast.error(failure.message),
                  })
                }
              >
                Reload
              </Button>
            ) : undefined
          }
        />
      </Group>
      <p className={styles.note}>
        Read with this PC&apos;s Azure CLI sign-in from Microsoft Entra ID. Being listed does not
        give anyone access: Azure DevOps still decides who can be assigned.
      </p>
    </Section>
  );
}
