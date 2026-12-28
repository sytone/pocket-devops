import { Avatar, Group, ListRow, Section, Skeleton } from '@/ui';
import { useCurrentUser } from '@/api/meta';

/** Who the server is acting as. */
export function AccountSection() {
  const user = useCurrentUser();

  return (
    <Section title="Account">
      <Group>
        {user.data ? (
          <ListRow
            plain
            leading={<Avatar person={user.data} size={40} />}
            title={user.data.displayName}
            subtitle={user.data.uniqueName}
          />
        ) : (
          <ListRow
            plain
            leading={<Skeleton width={40} height={40} radius="50%" />}
            title={
              user.isError ? 'Could not load your profile' : <Skeleton width="60%" height={15} />
            }
          />
        )}
      </Group>
    </Section>
  );
}
