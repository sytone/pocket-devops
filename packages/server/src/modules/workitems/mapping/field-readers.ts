import { mapIdentity, type RawIdentity } from '../../../core/mapping';

/** Typed readers for the untyped `fields` bag Azure DevOps returns on a work item. */

export const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;

export const asNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))
    return Number(value);
  return undefined;
};

export const asIdentity = (value: unknown) =>
  typeof value === 'string' || (typeof value === 'object' && value !== null)
    ? mapIdentity(value as RawIdentity | string)
    : undefined;

export const parseTags = (value: unknown): string[] =>
  typeof value === 'string'
    ? value
        .split(';')
        .map((tag) => tag.trim())
        .filter(Boolean)
    : [];

/** Any field value as display text: identities by name, objects as JSON, long text cut off. */
export function stringifyField(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    const identity = mapIdentity(value as RawIdentity);
    return identity ? identity.displayName : JSON.stringify(value);
  }
  const text = String(value);
  return text.length > 2000 ? `${text.slice(0, 2000)}…` : text;
}
