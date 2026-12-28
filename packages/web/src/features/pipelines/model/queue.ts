import { queueRunSchema, type QueueRunInput } from '@pocket/shared';

/** One editable key/value pair in the queue form. */
export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
}

export interface QueueDraft {
  definitionId: number | undefined;
  branch: string | undefined;
  parameters: KeyValueRow[];
  variables: KeyValueRow[];
}

/** What the queue sheet opens with. Everything is optional: the FAB starts empty, "Run again" fills it in. */
export interface QueuePrefill {
  definitionId?: number;
  /** Undefined means "the pipeline's default branch". */
  branch?: string;
  parameters?: Record<string, string>;
  variables?: Record<string, string>;
  /** Explains anything that could not be carried over, e.g. a pull request branch. */
  notice?: string;
}

export const KEY_MAX = 200;
export const VALUE_MAX = 10_000;

let rowCounter = 0;
export const newRow = (key = '', value = ''): KeyValueRow => ({
  id: `row-${++rowCounter}`,
  key,
  value,
});

export const rowsFromRecord = (record: Record<string, string> | undefined): KeyValueRow[] =>
  Object.entries(record ?? {}).map(([key, value]) => newRow(key, value));

/** Blank rows are ignored: the user added a row and never filled it. */
const filled = (row: KeyValueRow) => row.key.trim() !== '' || row.value !== '';

/** Per-row problems keyed by row id. Duplicate keys are compared case-insensitively, as ADO does. */
export function rowErrors(rows: readonly KeyValueRow[]): Map<string, string> {
  const errors = new Map<string, string>();
  const seen = new Set<string>();
  for (const row of rows.filter(filled)) {
    const key = row.key.trim();
    if (key === '') errors.set(row.id, 'Add a name');
    else if (key.length > KEY_MAX) errors.set(row.id, `Name is over ${KEY_MAX} characters`);
    else if (row.value.length > VALUE_MAX)
      errors.set(row.id, `Value is over ${VALUE_MAX.toLocaleString('en-US')} characters`);
    else if (seen.has(key.toLowerCase())) errors.set(row.id, 'Name is used twice');
    seen.add(key.toLowerCase());
  }
  return errors;
}

const toRecord = (rows: readonly KeyValueRow[]): Record<string, string> | undefined => {
  const entries = rows.filter(filled).map((row) => [row.key.trim(), row.value] as const);
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
};

export type QueueResult = { ok: true; payload: QueueRunInput } | { ok: false; error: string };

/** Builds the request body and validates it against the same schema the server enforces. */
export function buildQueuePayload(draft: QueueDraft): QueueResult {
  if (draft.definitionId === undefined) return { ok: false, error: 'Choose a pipeline.' };
  if (rowErrors(draft.parameters).size > 0 || rowErrors(draft.variables).size > 0) {
    return { ok: false, error: 'Fix the highlighted parameters first.' };
  }
  const candidate: QueueRunInput = {
    definitionId: draft.definitionId,
    ...(draft.branch?.trim() ? { branch: draft.branch.trim() } : {}),
    ...withDefined('templateParameters', toRecord(draft.parameters)),
    ...withDefined('variables', toRecord(draft.variables)),
  };
  const parsed = queueRunSchema.safeParse(candidate);
  return parsed.success
    ? { ok: true, payload: parsed.data }
    : { ok: false, error: 'Those options are not valid.' };
}

function withDefined<K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } {
  return value === undefined ? {} : ({ [key]: value } as { [P in K]?: V });
}

/** Counts shown on the review step. */
export const draftCounts = (draft: Pick<QueueDraft, 'parameters' | 'variables'>) => ({
  parameters: draft.parameters.filter(filled).length,
  variables: draft.variables.filter(filled).length,
});
