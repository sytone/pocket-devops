import type { TeamIteration } from '@pocket/shared';

const TIME_FRAME_RANK = { current: 0, future: 1, past: 2 } as const;

const time = (value: string | undefined): number => (value ? Date.parse(value) : Number.NaN);

/** Current first, then upcoming (soonest first), then past (most recent first). */
export function sortIterations(iterations: readonly TeamIteration[]): TeamIteration[] {
  return [...iterations].sort((a, b) => {
    const byFrame = TIME_FRAME_RANK[a.timeFrame] - TIME_FRAME_RANK[b.timeFrame];
    if (byFrame !== 0) return byFrame;
    const start = time(a.startDate) - time(b.startDate);
    if (Number.isNaN(start) || start === 0) return a.name.localeCompare(b.name);
    return a.timeFrame === 'past' ? -start : start;
  });
}

/** The iteration to open on: the current one, else the next upcoming, else the most recent past one. */
export function defaultIteration(iterations: readonly TeamIteration[]): TeamIteration | undefined {
  return sortIterations(iterations)[0];
}

const TIME_FRAME_LABELS = { current: 'Current', future: 'Upcoming', past: 'Past' } as const;
export const timeFrameLabel = (iteration: TeamIteration): string =>
  TIME_FRAME_LABELS[iteration.timeFrame];

/** "Jan 5 – Jan 18", with years only when the range crosses them or is not this year. */
export function iterationRange(
  iteration: Pick<TeamIteration, 'startDate' | 'finishDate'>,
  now = new Date(),
): string | undefined {
  const { startDate, finishDate } = iteration;
  if (!startDate || !finishDate) return undefined;
  const start = new Date(startDate);
  const finish = new Date(finishDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(finish.getTime())) return undefined;
  const withYear =
    start.getFullYear() !== finish.getFullYear() || start.getFullYear() !== now.getFullYear();
  const format = new Intl.DateTimeFormat(
    undefined,
    withYear
      ? { month: 'short', day: 'numeric', year: 'numeric' }
      : { month: 'short', day: 'numeric' },
  );
  return `${format.format(start)} – ${format.format(finish)}`;
}
