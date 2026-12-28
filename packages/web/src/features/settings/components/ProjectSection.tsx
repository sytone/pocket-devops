import { FolderGit2, SquareArrowOutUpRight } from 'lucide-react';
import { useState } from 'react';
import { adoProjectUrl } from '@pocket/shared';
import { useProjects } from '@/api/meta';
import { useProject } from '@/app/ProjectProvider';
import { Badge, Group, ListRow, PickerSheet, Section, type PickerOption } from '@/ui';

/** Switches the Azure DevOps project every screen is scoped to. */
export function ProjectSection() {
  const { project, defaultProject, organization, setProject } = useProject();
  const projects = useProjects();
  const [open, setOpen] = useState(false);

  const options: PickerOption<string>[] = (projects.data ?? []).map((p) => ({
    value: p.name,
    label: p.name,
    description: p.name === defaultProject ? 'Default project' : p.description,
  }));

  const webUrl = adoProjectUrl(organization, project);

  return (
    <Section title="Project">
      <Group>
        <ListRow
          title={project}
          subtitle={organization}
          leading={<FolderGit2 size={20} />}
          trailing={project === defaultProject ? <Badge tone="info">Default</Badge> : undefined}
          onClick={() => setOpen(true)}
        />
        <ListRow
          href={webUrl}
          title="Open in Azure DevOps"
          leading={<SquareArrowOutUpRight size={20} />}
        />
      </Group>
      <PickerSheet
        open={open}
        title="Choose a project"
        options={options}
        value={project}
        searchable
        loading={projects.isPending}
        emptyText="No projects found"
        onSelect={(name) => {
          if (name !== project) setProject(name);
        }}
        onClose={() => setOpen(false)}
      />
    </Section>
  );
}
