const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});
const dateTime = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const timeOnly = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

const toDate = (value: string | number | Date): Date =>
  value instanceof Date ? value : new Date(value);

/** "just now", "12m ago", "3h ago", "2d ago", then a calendar date. */
export function timeAgo(
  value: string | number | Date | undefined,
  now: number = Date.now(),
): string {
  if (value === undefined) return '';
  const date = toDate(value);
  const diff = now - date.getTime();
  if (Number.isNaN(diff)) return '';
  if (diff < -MINUTE) return `in ${formatDuration(-diff)}`;
  if (diff < MINUTE) return 'just now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d ago`;
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return (sameYear ? shortDate : fullDate).format(date);
}

export const formatDate = (value: string | number | Date): string => fullDate.format(toDate(value));
export const formatDateTime = (value: string | number | Date): string =>
  dateTime.format(toDate(value));
export const formatTime = (value: string | number | Date): string => timeOnly.format(toDate(value));

/** "1h 23m", "4m 05s", "12s". Sub-second values read as "<1s". */
export function formatDuration(ms: number | undefined): string {
  if (ms === undefined || !Number.isFinite(ms) || ms < 0) return '';
  const total = Math.round(ms / 1000);
  if (total < 1) return '<1s';
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  return `${seconds}s`;
}

export function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

export const formatCount = (value: number): string =>
  value >= 10_000 ? `${(value / 1000).toFixed(value >= 100_000 ? 0 : 1)}k` : value.toLocaleString();

export const pluralize = (count: number, singular: string, plural = `${singular}s`): string =>
  `${count.toLocaleString()} ${count === 1 ? singular : plural}`;

export function initials(name: string): string {
  const parts = name
    .replace(/[<(].*$/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Stable hue (0-359) for a string, used to tint avatars of people without a photo. */
export function hueFromString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return hash % 360;
}

/** Last path segment: "/src/app/main.ts" -> "main.ts". */
export const baseName = (path: string): string => path.split('/').filter(Boolean).pop() ?? path;

/** Everything before the last segment: "/src/app/main.ts" -> "src/app". */
export function dirName(path: string): string {
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return parts.join('/');
}
