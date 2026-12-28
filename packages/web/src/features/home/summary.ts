/** "Good morning" for the hour of day (0-23). */
export function greetingFor(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Working late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** First name from "First Last" or "Last, First" display names. */
export function firstNameOf(displayName: string | undefined): string | undefined {
  const name = displayName?.trim();
  if (!name) return undefined;
  const afterComma = name.includes(',') ? name.split(',')[1]?.trim() : undefined;
  const first = (afterComma ?? name).split(/\s+/)[0];
  return first || undefined;
}

export interface CountLike {
  items: readonly unknown[];
  total?: number;
  hasNextPage: boolean;
}

/** "12", or "30+" when the list is longer than what was fetched and the server gave no total. */
export function countLabel({ items, total, hasNextPage }: CountLike): string {
  if (total !== undefined) return String(total);
  return `${items.length}${hasNextPage ? '+' : ''}`;
}
