import { ADO_ORGANIZATION_NAME } from './ado';
import { GUID_PATTERN } from './directory';

/**
 * Mention aliases: short names such as `@helper` that stand for one Azure DevOps identity. Azure DevOps
 * only notifies (and lets agents react to) its native `@<identity-guid>` syntax, which nobody can type on a
 * phone, so a comment written with an alias is converted before it is sent. The same rules decide what the
 * composer highlights and what the server converts, so the preview never promises more than is sent.
 */

export interface MentionAlias {
  /** As configured; matched case-insensitively. Letters, digits, `_` and `-`, starting with a letter. */
  alias: string;
  /** Azure DevOps identity id (a GUID), upper-case as Azure DevOps writes it. */
  id: string;
}

export interface MentionMatch {
  start: number;
  end: number;
  alias: string;
  id: string;
}

/** Azure DevOps' native mention syntax. */
export const nativeMention = (id: string): string => `@<${id}>`;

const ALIAS = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;

/**
 * Reads `MENTION_ALIASES`: entries `organization/alias=identity-guid`, separated by commas, semicolons or
 * whitespace. Only entries for `organization` are returned, so a shared settings file can never make one
 * organization's identity id appear in another organization's comments. Any malformed entry is an error
 * naming its position (not its value, so ids do not end up in logs), rather than a silently ignored alias.
 */
export function parseMentionAliases(raw: string | undefined, organization: string): MentionAlias[] {
  const entries = (raw ?? '').split(/[\s,;]+/).filter(Boolean);
  const problems: string[] = [];
  const result = new Map<string, MentionAlias>();
  for (const [index, entry] of entries.entries()) {
    const where = `entry ${index + 1}`;
    const eq = entry.indexOf('=');
    const slash = entry.indexOf('/');
    const org = slash > 0 ? entry.slice(0, slash) : '';
    const alias = eq > slash ? entry.slice(slash + 1, eq).replace(/^@/, '') : '';
    const id = eq > 0 ? entry.slice(eq + 1) : '';
    if (!ADO_ORGANIZATION_NAME.test(org) || !ALIAS.test(alias) || !GUID_PATTERN.test(id)) {
      problems.push(`${where} is not organization/alias=identity-guid`);
      continue;
    }
    if (org.toLowerCase() !== organization.toLowerCase()) continue;
    const key = alias.toLowerCase();
    if (result.has(key)) {
      problems.push(`${where} defines an alias twice for one organization`);
      continue;
    }
    result.set(key, { alias, id: id.toUpperCase() });
  }
  if (problems.length) throw new Error(problems.join('; '));
  return [...result.values()];
}

type Range = readonly [start: number, end: number];

// A fence line: optional blockquote markers, up to three spaces of indent, then three or more ` or ~.
const FENCE = /^(?: {0,3}>)* {0,3}(`{3,}|~{3,})/;

/** Fenced code blocks (also inside block quotes); an unclosed fence runs to the end, as Markdown renders it. */
function fencedBlocks(text: string): Range[] {
  const ranges: Range[] = [];
  let open: { char: string; length: number; start: number } | undefined;
  for (let lineStart = 0; lineStart <= text.length;) {
    const newline = text.indexOf('\n', lineStart);
    const lineEnd = newline < 0 ? text.length : newline;
    const marker = FENCE.exec(text.slice(lineStart, lineEnd))?.[1];
    if (marker && !open) open = { char: marker[0]!, length: marker.length, start: lineStart };
    else if (marker && open && marker[0] === open.char && marker.length >= open.length) {
      ranges.push([open.start, lineEnd]);
      open = undefined;
    }
    lineStart = lineEnd + 1;
  }
  if (open) ranges.push([open.start, text.length]);
  return ranges;
}

/** Inline code: a run of N backticks up to the next run of exactly N, so a longer run inside does not end it. */
function codeSpans(text: string, fences: readonly Range[]): Range[] {
  const runs: Range[] = [];
  const inFence = cursor(fences);
  const ticks = /`+/g;
  for (let m = ticks.exec(text); m; m = ticks.exec(text)) {
    if (!inFence(m.index)) runs.push([m.index, m.index + m[0].length]);
  }
  // next[i]: the following run with the same length, found in one backwards pass.
  const next = new Array<number>(runs.length).fill(-1);
  const lastOfLength = new Map<number, number>();
  for (let i = runs.length - 1; i >= 0; i--) {
    const length = runs[i]![1] - runs[i]![0];
    next[i] = lastOfLength.get(length) ?? -1;
    lastOfLength.set(length, i);
  }
  const spans: Range[] = [];
  for (let i = 0; i < runs.length; i++) {
    const close = next[i]!;
    if (close < 0) continue; // An unmatched run is just backticks.
    spans.push([runs[i]![0], runs[close]![1]]);
    i = close;
  }
  return spans;
}

/** `scheme://...` URLs, found from each `://` so the scan stays linear on any input. */
function schemeUrls(text: string): Range[] {
  const ranges: Range[] = [];
  for (
    let at = text.indexOf('://'), end = 0;
    at >= 0;
    at = text.indexOf('://', Math.max(end, at + 3))
  ) {
    let start = at;
    while (start > 0 && /[A-Za-z0-9+.-]/.test(text[start - 1]!)) start--;
    while (start < at && !/[A-Za-z]/.test(text[start]!)) start++;
    if (start === at) continue;
    end = at + 3;
    while (end < text.length && !/[\s<>]/.test(text[end]!)) end++;
    ranges.push([start, end]);
  }
  return ranges;
}

const LINKS = [
  /\bwww\.[^\s<>]*/g, // bare www. links
  /<[^<>\s]*>/g, // autolinks such as <https://...> and <someone@example.com> (checked below)
  /\]\(\s*<?[^)\s>]*/g, // inline link destinations: [text](destination)
  /^ {0,3}\[[^\]\n]+\]:[ \t]*<?[^\s>]*/gm, // reference definitions: [label]: destination
];

/** Sorted, non-overlapping ranges where `@` is literal text: code, URLs, link destinations and autolinks. */
function literalRanges(text: string): Range[] {
  const fences = fencedBlocks(text);
  const ranges = [...fences, ...codeSpans(text, fences), ...schemeUrls(text)];
  for (const pattern of LINKS) {
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
      if (m[0].startsWith('<')) {
        // Only <scheme:...> and <address@host> are autolinks, and a native mention `@<guid>` is neither.
        if (!/[:@]/.test(m[0]) || text[m.index - 1] === '@') continue;
      }
      ranges.push([m.index, m.index + m[0].length]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/** Membership test for sorted, non-overlapping ranges, asked about positions in increasing order. */
function cursor(ranges: readonly Range[]): (position: number) => boolean {
  let i = 0;
  return (position) => {
    while (i < ranges.length && ranges[i]![1] <= position) i++;
    return i < ranges.length && ranges[i]![0] <= position;
  };
}

// Characters that may sit right before a mention. Anything else (letters, digits, `.`, `/`, `\\`, `@`,
// `=`...) means the `@` is part of an e-mail address, a path, an escape or another token.
const BEFORE = /[\s([{"'*~>!?,;]/;

/** Every `@name` written as a standalone mention outside code, links and e-mail addresses, in order. */
function standaloneMentions(text: string): { start: number; end: number; name: string }[] {
  if (!text.includes('@')) return [];
  const literal = cursor(literalRanges(text));
  const found: { start: number; end: number; name: string }[] = [];
  const candidate = /@([A-Za-z][A-Za-z0-9_-]*)/g;
  for (let m = candidate.exec(text); m; m = candidate.exec(text)) {
    const start = m.index;
    const end = start + m[0].length;
    const before = text[start - 1];
    if (before !== undefined && !BEFORE.test(before)) continue;
    const after = text[end];
    const afterNext = text[end + 1];
    if (after === '@' || after === '/' || after === '\\') continue;
    if (after === '.' && afterNext !== undefined && /[A-Za-z0-9]/.test(afterNext)) continue;
    if (literal(start)) continue;
    found.push({ start, end, name: m[1]! });
  }
  return found;
}

/** Whether the text has any standalone `@name`, configured or not. */
export const hasMentionCandidates = (text: string): boolean => standaloneMentions(text).length > 0;

/** Configured aliases written as standalone mentions, outside code, links and e-mail addresses. */
export function findMentions(text: string, aliases: readonly MentionAlias[]): MentionMatch[] {
  if (!aliases.length) return [];
  const byName = new Map(aliases.map((a) => [a.alias.toLowerCase(), a]));
  const matches: MentionMatch[] = [];
  for (const { start, end, name } of standaloneMentions(text)) {
    const alias = byName.get(name.toLowerCase());
    if (alias) matches.push({ start, end, alias: alias.alias, id: alias.id });
  }
  return matches;
}

/** The text Azure DevOps should receive: each recognized alias replaced by its native mention. */
export function resolveMentions(text: string, aliases: readonly MentionAlias[]): string {
  const matches = findMentions(text, aliases);
  let out = '';
  let last = 0;
  for (const match of matches) {
    out += text.slice(last, match.start) + nativeMention(match.id);
    last = match.end;
  }
  return out + text.slice(last);
}

/** For display: native mentions of known identities become `@alias`; unknown ones stay as they are. */
export function displayMentions(text: string, aliases: readonly MentionAlias[]): string {
  if (!aliases.length || !text.includes('@<')) return text;
  const byId = new Map(aliases.map((a) => [a.id.toLowerCase(), a.alias]));
  const literal = cursor(literalRanges(text));
  return text.replace(/@<([0-9A-Fa-f-]{36})>/g, (whole, id: string, offset: number) => {
    const alias = byId.get(id.toLowerCase());
    if (!alias || literal(offset)) return whole;
    return `@${alias}`;
  });
}
