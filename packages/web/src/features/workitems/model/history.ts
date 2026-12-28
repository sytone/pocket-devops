import {
  WORK_ITEM_BOOKKEEPING_FIELDS,
  type IdentityRef,
  type WorkItemUpdate,
} from '@pocket/shared';
import { htmlToText } from '@/lib/html';

export type ChangeKind = 'added' | 'changed' | 'cleared';

export interface HistoryChange {
  field: string;
  label: string;
  kind: ChangeKind;
  from?: string;
  to?: string;
}

export interface HistoryEntry {
  key: string;
  rev: number;
  by: IdentityRef;
  /** ISO time; undefined when neither the update nor the fallback has a usable one. */
  date?: string;
  kind: 'created' | 'updated' | 'links';
  /** The type, for a created entry. */
  createdAs?: string;
  changes: HistoryChange[];
  linksAdded: string[];
  linksRemoved: string[];
}

export const VALUE_PREVIEW_CHARS = 160;

/** Azure DevOps stamps the current revision with a far-future date; it is not a real time. */
const isPlaceholderDate = (value: string | undefined): boolean =>
  !value || Number.parseInt(value.slice(0, 4), 10) >= 9000;

/**
 * Display-only noise on top of the shared bookkeeping fields. System.Id reaches the browser (it marks the
 * creation revision) but is not itself shown as a change.
 */
const DISPLAY_NOISE_FIELDS = new Set([
  'System.Id',
  'System.AreaId',
  'System.IterationId',
  'System.NodeName',
  'System.IsDeleted',
  'System.TeamProject',
  'System.CreatedDate',
  'System.CreatedBy',
  // Comments are already shown on the Discussion tab.
  'System.History',
  'Microsoft.VSTS.Common.StackRank',
  'Microsoft.VSTS.Common.BacklogPriority',
]);

const LEVEL_FIELD = /^System\.(?:Area|Iteration)Level\d+$/;

export const isNoiseField = (field: string): boolean =>
  WORK_ITEM_BOOKKEEPING_FIELDS.has(field) ||
  DISPLAY_NOISE_FIELDS.has(field) ||
  LEVEL_FIELD.test(field);

/** A readable, single-line, length-limited rendering of a field value. */
export function previewValue(
  value: string | undefined,
  max = VALUE_PREVIEW_CHARS,
): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text = (/[<&]/.test(value) ? htmlToText(value) : value).replace(/\s+/g, ' ').trim();
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

const STATE_FIRST = (change: HistoryChange) => (change.field === 'System.State' ? 0 : 1);

function toChange(raw: WorkItemUpdate['changes'][number]): HistoryChange | undefined {
  if (isNoiseField(raw.field)) return undefined;
  const from = previewValue(raw.oldValue);
  const to = previewValue(raw.newValue);
  if (from === to) return undefined;
  const kind: ChangeKind = from === undefined ? 'added' : to === undefined ? 'cleared' : 'changed';
  return { field: raw.field, label: raw.label, kind, from, to };
}

/**
 * Turns the server's updates into timeline entries: noise fields are dropped, values are shortened,
 * the creation entry is recognised and entries with nothing to show disappear.
 * `fallbackDate` stands in for the current revision, whose own date is a placeholder.
 */
export function buildHistory(
  updates: readonly WorkItemUpdate[],
  fallbackDate?: string,
): HistoryEntry[] {
  const entries: HistoryEntry[] = [];

  updates.forEach((update, index) => {
    const typeChange = update.changes.find((change) => change.field === 'System.WorkItemType');
    const created = update.changes.some((change) => change.field === 'System.Id');
    const changes = update.changes
      .filter((change) => !(created && change.field === 'System.WorkItemType'))
      .map(toChange)
      .filter((change): change is HistoryChange => change !== undefined)
      .sort((a, b) => STATE_FIRST(a) - STATE_FIRST(b));

    const linksAdded = update.relationsAdded;
    const linksRemoved = update.relationsRemoved;
    if (!created && changes.length === 0 && linksAdded.length === 0 && linksRemoved.length === 0)
      return;

    const date = !isPlaceholderDate(update.revisedDate)
      ? update.revisedDate
      : index === 0
        ? fallbackDate
        : undefined;
    entries.push({
      key: `${update.rev}-${index}`,
      rev: update.rev,
      by: update.revisedBy,
      date,
      kind: created ? 'created' : changes.length === 0 ? 'links' : 'updated',
      createdAs: created ? typeChange?.newValue : undefined,
      changes,
      linksAdded,
      linksRemoved,
    });
  });

  return entries;
}

/** Short description of a change for screen readers and compact layouts. */
export function describeChange(change: HistoryChange): string {
  if (change.kind === 'added') return `${change.label} set to ${change.to}`;
  if (change.kind === 'cleared') return `${change.label} cleared (was ${change.from})`;
  return `${change.label} changed from ${change.from} to ${change.to}`;
}
