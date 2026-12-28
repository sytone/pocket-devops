import type { BacklogLevel } from '@pocket/shared';

const REQUIREMENT_LEVEL = /backlog items|stories|requirements|issues/i;

/** The backlog to open first: the requirement level (stories / backlog items), else the first level. */
export function defaultLevel(levels: readonly BacklogLevel[]): BacklogLevel | undefined {
  const visible = levels.filter((level) => !level.isHidden);
  return visible.find((level) => REQUIREMENT_LEVEL.test(level.name)) ?? visible[0] ?? levels[0];
}
