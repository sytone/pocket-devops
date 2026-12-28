import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { vi } from 'vitest';
import { ToastProvider } from '@/ui';

type Handler = unknown | ((url: URL, init: RequestInit | undefined) => unknown);

/** Answers fetch from a table of `pathname -> body`, so a whole screen can run without a server. */
export function mockApi(routes: Record<string, Handler>) {
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const hit = routes[url.pathname];
    if (hit === undefined) {
      const body = {
        error: { code: 'NOT_FOUND', message: `No mock for ${url.pathname}`, status: 404 },
      };
      return new Response(JSON.stringify(body), { status: 404 });
    }
    const body =
      typeof hit === 'function' ? (hit as (u: URL, i?: RequestInit) => unknown)(url, init) : hit;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

/** The urls requested so far, as "pathname?search". */
export const requested = (mock: ReturnType<typeof mockApi>): string[] =>
  mock.mock.calls.map(([input]) => String(input));

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

/** Renders a screen at `route`, matched against `path`, with the providers the app shell normally supplies. */
export function renderScreen(ui: ReactElement, { path, route }: { path: string; route: string }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <Where />
          <Routes>
            <Route path={path} element={ui} />
            <Route path="*" element={null} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}
