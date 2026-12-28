import type { TreeEntry } from '@pocket/shared';
import { looksLikeFolder, resolveRelativePath } from './paths';
import { fileUrl, rawFileUrl, repoUrl } from './urls';
import type { RefSelection } from './version';

/** Where a markdown document lives, so its relative links and images can be pointed at the right place. */
export interface MarkdownContext {
  repo: string;
  /** Repo-rooted folder that contains the markdown file. */
  dir: string;
  ref?: RefSelection;
  /** Entries of `dir`, when known; they settle whether a link points at a file or a folder. */
  siblings?: readonly TreeEntry[];
}

const isAbsoluteUrl = (value: string): boolean => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value);

/** Relative image paths become raw file URLs of the same ref; everything else is left as written. */
export function resolveRepoImage(src: string, context: MarkdownContext): string {
  if (isAbsoluteUrl(src)) return src;
  const path = resolveRelativePath(context.dir, src);
  return path ? rawFileUrl(context.repo, path, context.ref) : src;
}

/** Relative links open the file viewer or the folder browser; external links and anchors are not touched. */
export function resolveRepoLink(href: string, context: MarkdownContext): string | undefined {
  if (isAbsoluteUrl(href) || href.startsWith('#')) return undefined;
  const path = resolveRelativePath(context.dir, href);
  if (!path) return undefined;
  return looksLikeFolder(path, href, context.siblings)
    ? repoUrl(context.repo, { ref: context.ref, path })
    : fileUrl(context.repo, path, { ref: context.ref });
}
