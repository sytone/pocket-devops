import { useLayoutEffect } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { TABS, TabBar } from './TabBar';

const TAB_ROOTS = new Set(TABS.map((tab) => tab.to));

/** Frame around every screen. The tab bar only appears on the top-level screens; detail screens get the full height. */
export function AppShell() {
  const { pathname } = useLocation();
  const showTabs = TAB_ROOTS.has(pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname);

  // On the root element, not a wrapper, so portalled toasts and sheets can read it too.
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    root.setProperty(
      '--bottom-inset',
      showTabs ? 'calc(var(--tabbar-h) + var(--safe-bottom))' : 'var(--safe-bottom)',
    );
    return () => {
      root.removeProperty('--bottom-inset');
    };
  }, [showTabs]);

  return (
    <>
      <Outlet />
      {showTabs && <TabBar />}
      <ScrollRestoration />
    </>
  );
}
