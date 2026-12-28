import { useCallback, useEffect, useMemo, useState } from 'react';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { UNAUTHORIZED_EVENT } from '@/api/client';
import { fetchHealth, fetchSession } from '@/api/meta';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { ToastProvider } from '@/ui/Toast';
import { ErrorState, Spinner } from '@/ui/States';
import { DataProvider } from './DataProvider';
import { ProjectProvider } from './ProjectProvider';
import { ThemeProvider } from './ThemeProvider';
import { routes } from './routes';
import styles from './App.module.css';

type Boot =
  | { state: 'loading' }
  | { state: 'login'; linkFailed: boolean }
  | { state: 'ready'; organization: string; defaultProject: string }
  | { state: 'failed'; error: unknown };

const linkFailed = (): boolean =>
  new URLSearchParams(window.location.search).get('login') === 'failed';

function Splash({ children }: { children?: React.ReactNode }) {
  return <div className={styles.splash}>{children ?? <Spinner />}</div>;
}

function Workspace({
  organization,
  defaultProject,
}: {
  organization: string;
  defaultProject: string;
}) {
  // The router is created once; changing project swaps the data cache underneath it.
  const router = useMemo(() => createBrowserRouter(routes), []);
  return (
    <ProjectProvider defaultProject={defaultProject} organization={organization}>
      <DataProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </DataProvider>
    </ProjectProvider>
  );
}

export function App() {
  const [boot, setBoot] = useState<Boot>({ state: 'loading' });

  const start = useCallback(async () => {
    setBoot({ state: 'loading' });
    try {
      const session = await fetchSession();
      if (!session.authenticated) {
        setBoot({ state: 'login', linkFailed: linkFailed() });
        return;
      }
      const health = await fetchHealth();
      setBoot({
        state: 'ready',
        organization: health.organization,
        defaultProject: health.defaultProject,
      });
    } catch (error) {
      setBoot({ state: 'failed', error });
    }
  }, []);

  useEffect(() => {
    void start();
  }, [start]);

  // Any API call answering "not signed in" sends the user back to the code screen.
  useEffect(() => {
    const onUnauthorized = () => setBoot({ state: 'login', linkFailed: false });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  return (
    <ThemeProvider>
      {boot.state === 'loading' && <Splash />}
      {boot.state === 'failed' && (
        <Splash>
          <ErrorState error={boot.error} onRetry={() => void start()} />
        </Splash>
      )}
      {boot.state === 'login' && (
        <LoginScreen linkFailed={boot.linkFailed} onAuthenticated={() => void start()} />
      )}
      {boot.state === 'ready' && (
        <Workspace organization={boot.organization} defaultProject={boot.defaultProject} />
      )}
    </ThemeProvider>
  );
}
