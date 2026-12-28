import { History, X } from 'lucide-react';
import { Group, IconButton, ListRow, Section } from '@/ui';

interface RecentSearchesProps {
  recent: readonly string[];
  onPick: (query: string) => void;
  onClear: () => void;
}

export function RecentSearches({ recent, onPick, onClear }: RecentSearchesProps) {
  if (recent.length === 0) return null;
  return (
    <Section
      title="Recent"
      action={
        <IconButton label="Clear recent searches" onClick={onClear}>
          <X size={18} />
        </IconButton>
      }
    >
      <Group>
        {recent.map((entry) => (
          <ListRow
            key={entry}
            plain
            leading={<History size={18} />}
            title={entry}
            onClick={() => onPick(entry)}
          />
        ))}
      </Group>
    </Section>
  );
}
