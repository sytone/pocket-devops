import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeMode } from '@/app/ThemeProvider';
import { Section, Segmented, type TabOption } from '@/ui';

const OPTIONS: readonly TabOption<ThemeMode>[] = [
  {
    value: 'auto',
    label: (
      <>
        <Monitor size={16} aria-hidden /> Auto
      </>
    ),
  },
  {
    value: 'light',
    label: (
      <>
        <Sun size={16} aria-hidden /> Light
      </>
    ),
  },
  {
    value: 'dark',
    label: (
      <>
        <Moon size={16} aria-hidden /> Dark
      </>
    ),
  },
];

export function AppearanceSection() {
  const { mode, setMode } = useTheme();
  return (
    <Section title="Appearance">
      <Segmented label="Theme" options={OPTIONS} value={mode} onChange={setMode} />
    </Section>
  );
}
