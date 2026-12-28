import type { IdentityRef } from '@pocket/shared';
import { isAssignableName } from './validation';

const key = (person: Pick<IdentityRef, 'uniqueName'>) => person.uniqueName.trim().toLowerCase();

/**
 * Everyone who can be picked as assignee: the signed-in user first, then the current assignee (who may
 * not be on the team any more), then the team sorted by name. Duplicates are removed by unique name.
 */
export function buildPeople(
  me: IdentityRef | undefined,
  members: readonly IdentityRef[],
  current: IdentityRef | undefined,
): IdentityRef[] {
  const seen = new Set<string>();
  const people: IdentityRef[] = [];
  const add = (person: IdentityRef | undefined) => {
    if (!person?.uniqueName || seen.has(key(person))) return;
    seen.add(key(person));
    people.push(person);
  };
  add(me);
  add(current);
  [...members].sort((a, b) => a.displayName.localeCompare(b.displayName)).forEach(add);
  return people;
}

/** Other names or addresses a person is known by (e.g. from the directory), by lower-cased unique name. */
export type PersonAliases = ReadonlyMap<string, readonly string[]>;

const searchText = (person: IdentityRef, aliases?: PersonAliases) =>
  [person.displayName, person.uniqueName, ...(aliases?.get(key(person)) ?? [])]
    .join(' ')
    .toLowerCase();

/** People whose name, email or alias contains the text; everyone for a blank query. */
export function filterPeople(
  people: readonly IdentityRef[],
  query: string,
  aliases?: PersonAliases,
): IdentityRef[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...people];
  return people.filter((person) => searchText(person, aliases).includes(needle));
}

/** The email the user typed when it can be assigned and is not already someone in the list. */
export function typedAssignee(
  people: readonly IdentityRef[],
  query: string,
  aliases?: PersonAliases,
): string | undefined {
  const typed = query.trim();
  if (!isAssignableName(typed)) return undefined;
  const wanted = typed.toLowerCase();
  const known = people.some(
    (person) =>
      key(person) === wanted ||
      (aliases?.get(key(person)) ?? []).some((alias) => alias.toLowerCase() === wanted),
  );
  return known ? undefined : typed;
}
