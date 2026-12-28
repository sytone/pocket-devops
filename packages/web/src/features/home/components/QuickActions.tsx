import { FolderGit2, Plus, Workflow } from 'lucide-react';
import { routes } from '@/lib/routes';
import { Group, ListRow, Section } from '@/ui';

/** Shortcuts to the places the tab bar does not reach in one tap. */
export function QuickActions() {
  return (
    <Section title="Shortcuts">
      <Group>
        <ListRow
          to={routes.newWorkItem()}
          leading={<Plus size={20} />}
          title="New work item"
          subtitle="Bug, task, user story…"
        />
        <ListRow
          to={routes.code({ tab: 'repos' })}
          leading={<FolderGit2 size={20} />}
          title="Browse repositories"
          subtitle="Files, commits and branches"
        />
        <ListRow
          to={routes.pipelines({ tab: 'pipelines' })}
          leading={<Workflow size={20} />}
          title="All pipelines"
          subtitle="Definitions you can run"
        />
      </Group>
    </Section>
  );
}
