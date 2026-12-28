import { useLocation } from 'react-router';

/**
 * Where the top bar's back arrow should go. With history to return to that is "back"; when the page was
 * opened directly (a shared link, the installed app) it is `fallback`, so the arrow never leaves the app.
 */
export function useBack(fallback: string): true | string {
  useLocation(); // re-evaluate after every navigation
  const index = (window.history.state as { idx?: number } | null)?.idx;
  return typeof index === 'number' && index > 0 ? true : fallback;
}
