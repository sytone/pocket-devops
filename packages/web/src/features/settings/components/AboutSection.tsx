import { Group, ListRow, Section } from '@/ui';
import { useHealth } from '@/api/meta';
import { useProject } from '@/app/ProjectProvider';

/** Where the app is served from and a reminder of how to install it on a phone. */
export function AboutSection() {
  const health = useHealth();
  const { organization } = useProject();

  return (
    <Section title="About">
      <Group>
        <ListRow
          plain
          title="Pocket DevOps"
          subtitle={health.data ? `Version ${health.data.version}` : undefined}
        />
        <ListRow plain title="Organization" subtitle={organization} />
        <ListRow plain title="Served from" subtitle={window.location.host} />
        <ListRow
          plain
          wrap
          title="Add to home screen"
          subtitle="Safari: Share, then Add to Home Screen. Chrome: menu, then Add to Home screen. It opens full screen like an app."
        />
      </Group>
    </Section>
  );
}
