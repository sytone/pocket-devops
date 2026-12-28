import { ExternalLink } from 'lucide-react';
import { IconButton } from '@/ui';

/** Top bar action that opens the Azure DevOps page for the current item in a new tab. */
export function OpenExternalButton({
  url,
  label = 'Open in Azure DevOps',
}: {
  url: string | undefined;
  label?: string;
}) {
  if (!url) return null;
  return (
    <IconButton label={label} onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>
      <ExternalLink size={20} />
    </IconButton>
  );
}
