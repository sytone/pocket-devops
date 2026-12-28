import { useSearchParams } from 'react-router';
import type { WorkItemTypeInfo } from '@pocket/shared';
import { ErrorState, ListSkeleton, Screen } from '@/ui';
import { useWorkItemTypes } from '../api';
import { NewWorkItemForm } from '../create/NewWorkItemForm';
import { useCreateForm } from '../create/useCreateForm';
import { parseParentId } from '../model/createForm';

interface BodyProps {
  types: readonly WorkItemTypeInfo[];
  requestedType: string | null;
  parentId?: number;
}

/** Mounted only once the types are known, so the form can start on the right type without a flicker. */
function FormBody({ types, requestedType, parentId }: BodyProps) {
  const form = useCreateForm({ types, requestedType, parentId });
  return <NewWorkItemForm form={form} />;
}

/** /work/new?type=&parent= - create a work item, optionally under a parent. */
export default function NewWorkItemPage() {
  const [params] = useSearchParams();
  const types = useWorkItemTypes();
  const requestedType = params.get('type');
  const parentId = parseParentId(params.get('parent'));

  return (
    <Screen title="New work item" back>
      {types.data ? (
        <FormBody
          key={`${requestedType}:${parentId}`}
          types={types.data}
          requestedType={requestedType}
          parentId={parentId}
        />
      ) : types.isPending ? (
        <ListSkeleton rows={4} />
      ) : (
        <ErrorState error={types.error} onRetry={() => void types.refetch()} />
      )}
    </Screen>
  );
}
