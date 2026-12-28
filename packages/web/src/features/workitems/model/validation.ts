export const TITLE_MAX = 255;
export const EFFORT_MAX = 10000;
export const COMMENT_MAX = 30_000;

/** Why a comment cannot be sent yet, or undefined when it can. Blank is not an error to show, just not sendable. */
export function validateComment(value: string): string | undefined {
  return value.trim().length > COMMENT_MAX
    ? `Comments can be up to ${COMMENT_MAX.toLocaleString()} characters.`
    : undefined;
}

/** Error text for an invalid title, or undefined when it is fine. */
export function validateTitle(value: string): string | undefined {
  const title = value.trim();
  if (!title) return 'Enter a title.';
  if (title.length > TITLE_MAX)
    return `Keep the title under ${TITLE_MAX} characters (now ${title.length}).`;
  return undefined;
}

/** Parses "3", "3.5" or "3,5" into a number; blank is NaN so callers must treat it as invalid. */
export function parseAmount(value: string): number {
  const text = value.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return Number.NaN;
  return Number(text);
}

/** Error text for an effort-like value (points, hours), or undefined when it is valid. */
export function validateAmount(value: string, label: string): string | undefined {
  const text = value.trim();
  if (!text) return `Enter ${label.toLowerCase()}, or 0.`;
  const amount = parseAmount(text);
  if (Number.isNaN(amount)) return `${label} must be a number like 3 or 2.5.`;
  if (amount > EFFORT_MAX) return `${label} can be at most ${EFFORT_MAX.toLocaleString()}.`;
  return undefined;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** True when the text looks like a unique name that can be assigned. */
export const isAssignableName = (value: string): boolean => EMAIL.test(value.trim());

export const PRIORITIES = [1, 2, 3, 4] as const;

export const PRIORITY_LABELS: Record<number, string> = {
  1: 'Critical',
  2: 'High',
  3: 'Medium',
  4: 'Low',
};

/** Picker options for priority, valued by the number as text. */
export const PRIORITY_OPTIONS = PRIORITIES.map((value) => ({
  value: String(value),
  label: `${value} · ${PRIORITY_LABELS[value]}`,
}));

export const SEVERITIES = ['1 - Critical', '2 - High', '3 - Medium', '4 - Low'] as const;
