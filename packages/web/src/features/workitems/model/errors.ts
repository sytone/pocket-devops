/** Message shown in a toast or inline: the server's explanation plus its hint when it gave one. */
export function errorText(error: unknown, fallback = 'Something went wrong.'): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const { message, hint } = error as { message?: unknown; hint?: unknown };
    const text = typeof message === 'string' && message ? message : fallback;
    return typeof hint === 'string' && hint ? `${text} ${hint}` : text;
  }
  return fallback;
}
