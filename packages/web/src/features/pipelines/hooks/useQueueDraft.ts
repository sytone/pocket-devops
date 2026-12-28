import { useCallback, useMemo, useState } from 'react';
import {
  buildQueuePayload,
  rowErrors,
  rowsFromRecord,
  type KeyValueRow,
  type QueueDraft,
  type QueuePrefill,
} from '../model/queue';

export type { QueuePrefill };

/** State of the queue form. The branch belongs to the pipeline, so choosing another pipeline clears it. */
export function useQueueDraft(prefill: QueuePrefill) {
  const [draft, setDraft] = useState<QueueDraft>(() => ({
    definitionId: prefill.definitionId,
    branch: prefill.branch,
    parameters: rowsFromRecord(prefill.parameters),
    variables: rowsFromRecord(prefill.variables),
  }));

  const setPipeline = useCallback(
    (definitionId: number) =>
      setDraft((d) =>
        d.definitionId === definitionId ? d : { ...d, definitionId, branch: undefined },
      ),
    [],
  );
  const setBranch = useCallback(
    (branch: string | undefined) => setDraft((d) => ({ ...d, branch })),
    [],
  );
  const setParameters = useCallback(
    (parameters: KeyValueRow[]) => setDraft((d) => ({ ...d, parameters })),
    [],
  );
  const setVariables = useCallback(
    (variables: KeyValueRow[]) => setDraft((d) => ({ ...d, variables })),
    [],
  );

  const parameterErrors = useMemo(() => rowErrors(draft.parameters), [draft.parameters]);
  const variableErrors = useMemo(() => rowErrors(draft.variables), [draft.variables]);
  const result = useMemo(() => buildQueuePayload(draft), [draft]);

  return {
    draft,
    setPipeline,
    setBranch,
    setParameters,
    setVariables,
    parameterErrors,
    variableErrors,
    result,
  };
}

export type QueueDraftState = ReturnType<typeof useQueueDraft>;
