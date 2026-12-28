import {
  WORK_ITEM_BOOKKEEPING_FIELDS,
  type WorkItemComment,
  type WorkItemUpdate,
} from '@pocket/shared';
import { mapIdentity, mapIdentityOrUnknown } from '../../../core/mapping';
import { stripHtml } from '../../../core/text';
import { fieldLabel } from '../fields';
import type { RawComment, RawUpdate } from '../raw-types';
import { stringifyField } from './field-readers';
import { describeRelation } from './relations';

export function mapComment(raw: RawComment): WorkItemComment {
  const created = new Date(raw.createdDate).getTime();
  const modified = raw.modifiedDate ? new Date(raw.modifiedDate).getTime() : created;
  return {
    id: raw.id,
    text: raw.text ?? '',
    createdBy: mapIdentityOrUnknown(raw.createdBy),
    createdDate: raw.createdDate,
    modifiedDate: raw.modifiedDate,
    isEdited: modified - created > 2000,
  };
}

/**
 * Fields left out of an update. System.Id and System.WorkItemType are kept on purpose: the web app
 * uses them to recognise the creation revision.
 */
const isNoisyField = (name: string): boolean =>
  WORK_ITEM_BOOKKEEPING_FIELDS.has(name) || /^WEF_/i.test(name) || name.startsWith('System.Board');

function readableValue(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const text = stringifyField(value);
  const plain = /<[a-z][\s\S]*>/i.test(text) ? stripHtml(text) : text;
  return plain.length > 300 ? `${plain.slice(0, 300)}…` : plain;
}

export function mapUpdate(raw: RawUpdate): WorkItemUpdate {
  const changes = Object.entries(raw.fields ?? {})
    .filter(([name]) => !isNoisyField(name))
    .map(([name, change]) => ({
      field: name,
      label: fieldLabel(name),
      oldValue: readableValue(change.oldValue),
      newValue: readableValue(change.newValue),
    }))
    .filter((change) => change.oldValue !== change.newValue);

  return {
    rev: raw.rev,
    revisedBy: mapIdentity(raw.revisedBy) ?? {
      id: 'system',
      displayName: 'System',
      uniqueName: 'system',
    },
    revisedDate: raw.revisedDate,
    changes,
    relationsAdded: (raw.relations?.added ?? []).map(describeRelation),
    relationsRemoved: (raw.relations?.removed ?? []).map(describeRelation),
  };
}
