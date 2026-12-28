import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ProjectProvider } from '@/app/ProjectProvider';
import { ToastProvider } from '@/ui';

interface Options {
  /** Initial address, e.g. `/work/new?parent=7`. */
  url?: string;
  /** Route pattern the element is mounted on; defaults to matching everything. */
  path?: string;
  client?: QueryClient;
}

export const testQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });

/** Renders a feature screen with the router, query client and toasts it expects in the app shell. */
export function renderWithProviders(
  ui: ReactElement,
  { url = '/', path = '*', client = testQueryClient() }: Options = {},
) {
  const result = render(
    <QueryClientProvider client={client}>
      <ProjectProvider organization="contoso" defaultProject="Fabrikam Web">
        <ToastProvider>
          <MemoryRouter initialEntries={[url]}>
            <Routes>
              <Route path={path} element={ui} />
              <Route path="*" element={<div data-testid="elsewhere" />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </ProjectProvider>
    </QueryClientProvider>,
  );
  return { ...result, client };
}
