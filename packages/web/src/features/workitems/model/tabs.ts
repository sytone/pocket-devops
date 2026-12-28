export const DETAIL_TABS = ['details', 'discussion', 'links', 'history', 'files'] as const;
export type DetailTab = (typeof DETAIL_TABS)[number];

export const DETAIL_TAB_LABELS: Record<DetailTab, string> = {
  details: 'Details',
  discussion: 'Discussion',
  links: 'Links',
  history: 'History',
  files: 'Files',
};

export const DEFAULT_TAB: DetailTab = 'details';

/** The tab named in `?tab=`, or Details when it is missing or unknown. */
export function parseTab(value: string | null | undefined): DetailTab {
  return DETAIL_TABS.find((tab) => tab === value) ?? DEFAULT_TAB;
}

/** A work item id from a URL segment: only whole positive numbers count. */
export function parseWorkItemId(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}
