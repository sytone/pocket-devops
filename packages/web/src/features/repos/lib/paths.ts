import { extensionOf, type TreeEntry } from '@pocket/shared';

export const ROOT = '/';

/** Collapses `.`, `..` and repeated slashes into a repo-rooted path: "src//a/../b/" -> "/src/b". */
export function normalizePath(input: string | null | undefined): string {
  const parts: string[] = [];
  for (const segment of (input ?? '').split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') parts.pop();
    else parts.push(segment);
  }
  return `/${parts.join('/')}`;
}

export const splitPath = (path: string): string[] => normalizePath(path).split('/').filter(Boolean);

export const isRoot = (path: string): boolean => splitPath(path).length === 0;

export const nameOf = (path: string): string => splitPath(path).pop() ?? '';

export function parentPath(path: string): string {
  const parts = splitPath(path);
  parts.pop();
  return `/${parts.join('/')}`;
}

export const joinPath = (...segments: string[]): string => normalizePath(segments.join('/'));

export interface Crumb {
  name: string;
  path: string;
}

/** One crumb per folder, starting with the repository root. */
export function breadcrumbs(path: string, rootLabel: string): Crumb[] {
  const crumbs: Crumb[] = [{ name: rootLabel, path: ROOT }];
  let current = '';
  for (const segment of splitPath(path)) {
    current += `/${segment}`;
    crumbs.push({ name: segment, path: current });
  }
  return crumbs;
}

const safeDecode = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const stripQueryAndHash = (target: string): string => target.replace(/[?#].*$/, '');

/** Resolves a link written inside a markdown file; a leading "/" means the repository root. */
export function resolveRelativePath(fromDir: string, target: string): string | undefined {
  const cleaned = stripQueryAndHash(target).trim();
  if (!cleaned) return undefined;
  const decoded = safeDecode(cleaned);
  return normalizePath(decoded.startsWith('/') ? decoded : `${fromDir}/${decoded}`);
}

// Files that conventionally have no extension; without this "LICENSE" would be guessed to be a folder.
const EXTENSIONLESS_FILES = new Set([
  'license',
  'licence',
  'copying',
  'notice',
  'readme',
  'changelog',
  'contributing',
  'codeowners',
  'authors',
  'dockerfile',
  'makefile',
  'jenkinsfile',
  'procfile',
  'gemfile',
  'rakefile',
  'vagrantfile',
  '.gitignore',
  '.gitattributes',
  '.editorconfig',
  '.dockerignore',
  '.npmrc',
  '.env',
]);

/** Best guess whether a markdown link points at a folder, using the folder listing when it knows the answer. */
export function looksLikeFolder(
  path: string,
  rawTarget: string,
  siblings: readonly TreeEntry[] = [],
): boolean {
  const known = siblings.find((entry) => entry.path === path);
  if (known) return known.isFolder;
  if (stripQueryAndHash(rawTarget).endsWith('/')) return true;
  const name = nameOf(path);
  if (extensionOf(name)) return false;
  return !EXTENSIONLESS_FILES.has(name.toLowerCase());
}

const README_EXTENSIONS = ['md', 'markdown', 'mdx'];

/** The README to show under a folder listing; `README.md` wins over other markdown spellings. */
export function findReadme(entries: readonly TreeEntry[]): TreeEntry | undefined {
  const candidates = entries.filter((entry) => {
    if (entry.isFolder) return false;
    const match = /^readme\.([a-z]+)$/i.exec(entry.name);
    return match !== null && README_EXTENSIONS.includes((match[1] ?? '').toLowerCase());
  });
  const rank = (entry: TreeEntry): number => README_EXTENSIONS.indexOf(extensionOf(entry.name));
  return [...candidates].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))[0];
}

/** Folders first, then files, each alphabetical with numbers in natural order. */
export function sortEntries(entries: readonly TreeEntry[]): TreeEntry[] {
  return [...entries].sort(
    (a, b) =>
      Number(b.isFolder) - Number(a.isFolder) ||
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  );
}

export function filterEntries(entries: readonly TreeEntry[], query: string): TreeEntry[] {
  const needle = query.trim().toLowerCase();
  return needle
    ? entries.filter((entry) => entry.name.toLowerCase().includes(needle))
    : [...entries];
}
