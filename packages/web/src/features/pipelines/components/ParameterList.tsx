import { Group, ListRow, Section } from '@/ui';

interface ParameterListProps {
  title: string;
  values: Record<string, string> | undefined;
}

/** Name/value pairs the run was queued with. Renders nothing when there are none. */
export function ParameterList({ title, values }: ParameterListProps) {
  const entries = Object.entries(values ?? {});
  if (entries.length === 0) return null;
  return (
    <Section title={title} count={entries.length}>
      <Group>
        {entries.map(([name, value]) => (
          <ListRow
            key={name}
            wrap
            title={<span className="mono">{name}</span>}
            subtitle={<span className="mono">{value === '' ? '(empty)' : value}</span>}
          />
        ))}
      </Group>
    </Section>
  );
}
