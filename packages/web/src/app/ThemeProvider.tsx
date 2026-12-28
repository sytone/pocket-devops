import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { readStored, storageKey, writeStored } from '@/lib/storage';

export type ThemeMode = 'auto' | 'light' | 'dark';
type ResolvedTheme = 'light' | 'dark';

/** Global, not per project. public/theme-init.js reads the same key before the app loads. */
const STORAGE_KEY = storageKey('theme');
const META_COLOR: Record<ResolvedTheme, string> = { dark: '#0b0e14', light: '#f4f5fa' };

interface ThemeState {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeState | null>(null);

function readStoredMode(): ThemeMode {
  const value = readStored(STORAGE_KEY);
  return value === 'light' || value === 'dark' ? value : 'auto';
}

const systemPrefersLight = (): boolean =>
  window.matchMedia('(prefers-color-scheme: light)').matches;

function resolve(mode: ThemeMode): ResolvedTheme {
  if (mode === 'auto') return systemPrefersLight() ? 'light' : 'dark';
  return mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolve(readStoredMode()));

  useEffect(() => {
    const apply = () => setResolved(resolve(mode));
    apply();
    if (mode !== 'auto') return undefined;
    const query = window.matchMedia('(prefers-color-scheme: light)');
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [mode]);

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', META_COLOR[resolved]);
  }, [resolved]);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    writeStored(STORAGE_KEY, next === 'auto' ? undefined : next);
  }, []);

  const value = useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
