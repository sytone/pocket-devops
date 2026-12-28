import { Search, Settings } from 'lucide-react';
import { useNavigate } from 'react-router';
import { routes } from '@/lib/routes';
import { IconButton } from '@/ui';

export function HomeActions() {
  const navigate = useNavigate();
  return (
    <>
      <IconButton label="Search" onClick={() => navigate(routes.search())}>
        <Search size={22} />
      </IconButton>
      <IconButton label="Settings" onClick={() => navigate(routes.settings)}>
        <Settings size={22} />
      </IconButton>
    </>
  );
}
