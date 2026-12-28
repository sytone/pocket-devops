/** Azure DevOps paths start with "/" and are case-insensitive; make comparisons forgiving. */
export const normalizePath = (path: string): string =>
  (path.startsWith('/') ? path : `/${path}`).toLowerCase();

export const samePath = (a: string | undefined, b: string | undefined): boolean =>
  a !== undefined && b !== undefined && normalizePath(a) === normalizePath(b);

/** Path without the leading slash, for display: "/src/app.ts" -> "src/app.ts". */
export const displayPath = (path: string): string => path.replace(/^\/+/, '');

/** "refs/heads/main" -> "main". */
export const shortBranch = (ref: string): string => ref.replace(/^refs\/heads\//, '');
