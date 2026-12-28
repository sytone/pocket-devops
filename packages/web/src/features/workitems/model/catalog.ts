import type { Tone, WorkItemStateInfo, WorkItemTypeInfo } from '@pocket/shared';

/** Order in which state categories appear on a board. */
const CATEGORY_ORDER = ['Proposed', 'InProgress', 'Resolved', 'Completed', 'Removed'] as const;

export function toneForCategory(category: string | undefined): Tone {
  switch (category) {
    case 'InProgress':
      return 'info';
    case 'Resolved':
      return 'warning';
    case 'Completed':
      return 'success';
    default:
      return 'neutral';
  }
}

/** Category guessed from the state name, for states of types the server did not describe. */
export function guessCategory(state: string): string | undefined {
  const name = state.trim().toLowerCase();
  if (/^(removed|cut|rejected|obsolete)$/.test(name)) return 'Removed';
  if (/^(done|closed|completed|complete|finished|fixed|accepted)$/.test(name)) return 'Completed';
  if (/^resolved$/.test(name)) return 'Resolved';
  if (
    /^(active|committed|in progress|doing|started|in review|in testing|testing|in development)$/.test(
      name,
    )
  ) {
    return 'InProgress';
  }
  if (/^(new|to do|todo|proposed|approved|open|design|ready|not started)$/.test(name))
    return 'Proposed';
  return undefined;
}

export interface TypeCatalog {
  types: readonly WorkItemTypeInfo[];
  type: (name: string) => WorkItemTypeInfo | undefined;
  statesOf: (type: string) => readonly WorkItemStateInfo[];
  category: (type: string, state: string) => string | undefined;
  tone: (type: string, state: string) => Tone;
  /** Sort key that follows the board: Proposed, then In progress, Resolved, Completed, Removed. */
  stateRank: (state: string) => number;
  isDone: (type: string, state: string) => boolean;
  isRemoved: (type: string, state: string) => boolean;
}

const lower = (value: string) => value.trim().toLowerCase();

/** Lookups over the process's work item types. Works (with name-based guesses) before the types have loaded. */
export function createCatalog(types: readonly WorkItemTypeInfo[] = []): TypeCatalog {
  const byName = new Map(types.map((info) => [lower(info.name), info]));

  // A state can exist in several types (New, Active, Closed); its rank is the earliest it appears anywhere.
  const ranks = new Map<string, number>();
  for (const info of types) {
    info.states.forEach((state, index) => {
      const category = CATEGORY_ORDER.indexOf(state.category as (typeof CATEGORY_ORDER)[number]);
      const rank = (category === -1 ? CATEGORY_ORDER.length : category) * 1000 + index;
      const key = lower(state.name);
      ranks.set(key, Math.min(rank, ranks.get(key) ?? Infinity));
    });
  }

  const category = (type: string, state: string): string | undefined =>
    byName.get(lower(type))?.states.find((candidate) => lower(candidate.name) === lower(state))
      ?.category ?? guessCategory(state);

  return {
    types,
    type: (name) => byName.get(lower(name)),
    statesOf: (type) => byName.get(lower(type))?.states ?? [],
    category,
    tone: (type, state) => toneForCategory(category(type, state)),
    stateRank: (state) => {
      const known = ranks.get(lower(state));
      if (known !== undefined) return known;
      const guessed = CATEGORY_ORDER.indexOf(
        (guessCategory(state) ?? '') as (typeof CATEGORY_ORDER)[number],
      );
      return (guessed === -1 ? CATEGORY_ORDER.length : guessed) * 1000 + 500;
    },
    isDone: (type, state) => category(type, state) === 'Completed',
    isRemoved: (type, state) => category(type, state) === 'Removed',
  };
}

export const EMPTY_CATALOG: TypeCatalog = createCatalog();

const cache = new WeakMap<readonly WorkItemTypeInfo[], TypeCatalog>();

/** `createCatalog` memoised per types array, so a list of rows shares one catalog. */
export function catalogFor(types: readonly WorkItemTypeInfo[] | undefined): TypeCatalog {
  if (!types) return EMPTY_CATALOG;
  let catalog = cache.get(types);
  if (!catalog) {
    catalog = createCatalog(types);
    cache.set(types, catalog);
  }
  return catalog;
}
