import { cleanTags } from './patch';

/** Splits what the user typed into tags: azure devops separates tags with semicolons (commas work too). */
export function parseTagInput(text: string): string[] {
  return cleanTags(text.split(/[;,]/));
}

/** The tags plus whatever was typed, without duplicates (the first spelling wins). */
export function addTags(tags: readonly string[], text: string): string[] {
  return cleanTags([...tags, ...parseTagInput(text)]);
}

export function removeTag(tags: readonly string[], tag: string): string[] {
  const key = tag.toLowerCase();
  return tags.filter((candidate) => candidate.toLowerCase() !== key);
}

/** Suggestions that are not already chosen, in the order the server gave them. */
export function unusedSuggestions(
  suggestions: readonly string[] | undefined,
  chosen: readonly string[],
  limit = 12,
): string[] {
  const used = new Set(chosen.map((tag) => tag.toLowerCase()));
  return cleanTags(suggestions ?? [])
    .filter((tag) => !used.has(tag.toLowerCase()))
    .slice(0, limit);
}
