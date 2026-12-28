export const RUN_TABS = [
  { value: 'summary', label: 'Summary' },
  { value: 'stages', label: 'Stages' },
  { value: 'changes', label: 'Changes' },
  { value: 'tests', label: 'Tests' },
  { value: 'files', label: 'Files' },
] as const;

export type RunTab = (typeof RUN_TABS)[number]['value'];

/** Unknown or missing values fall back to the summary, so a stale link still opens something sensible. */
export function parseRunTab(value: string | null | undefined): RunTab {
  return RUN_TABS.find((tab) => tab.value === value)?.value ?? 'summary';
}
