export const PR_TABS = ['overview', 'files', 'comments', 'commits', 'checks'] as const;

export type PrTab = (typeof PR_TABS)[number];

/** The `?tab=` value from the URL; anything unknown falls back to the overview. */
export const asPrTab = (value: string | undefined): PrTab =>
  PR_TABS.includes(value as PrTab) ? (value as PrTab) : 'overview';
