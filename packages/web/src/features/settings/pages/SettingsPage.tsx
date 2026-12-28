import { Screen } from '@/ui';
import { AboutSection } from '../components/AboutSection';
import { AccountSection } from '../components/AccountSection';
import { AppearanceSection } from '../components/AppearanceSection';
import { ConnectionSection } from '../components/ConnectionSection';
import { OrgChartSection } from '../components/OrgChartSection';
import { ProjectSection } from '../components/ProjectSection';
import { SignOutSection } from '../components/SignOutSection';

export default function SettingsPage() {
  return (
    <Screen title="Settings" back="/">
      <AccountSection />
      <ProjectSection />
      <OrgChartSection />
      <ConnectionSection />
      <AppearanceSection />
      <AboutSection />
      <SignOutSection />
    </Screen>
  );
}
