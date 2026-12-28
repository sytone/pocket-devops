import { FileQuestion } from 'lucide-react';
import { useParams } from 'react-router';
import { ApiError } from '@/api/client';
import { EmptyState, ErrorState, ListSkeleton, Screen } from '@/ui';
import { useWorkItem } from '../api';
import { WorkItemScreen } from '../detail/WorkItemScreen';
import { parseWorkItemId } from '../model/tabs';

function NotFound({ id }: { id?: number }) {
  return (
    <Screen title="Work item" back>
      <EmptyState
        icon={<FileQuestion size={26} />}
        title="Work item not found"
        description={
          id === undefined
            ? 'That is not a valid work item number.'
            : `#${id} does not exist in this project, or you do not have access to it.`
        }
      />
    </Screen>
  );
}

function Loader({ id }: { id: number }) {
  const query = useWorkItem(id);

  if (query.isPending) {
    return (
      <Screen title={`Work item ${id}`} back>
        <ListSkeleton rows={5} />
      </Screen>
    );
  }
  if (query.data === undefined) {
    if (query.error instanceof ApiError && query.error.isNotFound) return <NotFound id={id} />;
    return (
      <Screen title={`Work item ${id}`} back>
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </Screen>
    );
  }
  return <WorkItemScreen item={query.data} />;
}

/** /work/:id - one work item with its tabs. Remounts per id so edit state never leaks between items. */
export default function WorkItemPage() {
  const { id: rawId } = useParams();
  const id = parseWorkItemId(rawId);
  return id === undefined ? <NotFound /> : <Loader key={id} id={id} />;
}
