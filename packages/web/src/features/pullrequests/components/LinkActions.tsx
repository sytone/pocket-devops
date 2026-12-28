import { ExternalLink, Share2 } from 'lucide-react';
import { IconButton, useToast } from '@/ui';
import { shareLink } from '../share';

/** Top-bar buttons: hand the Azure DevOps link to the share sheet (or copy it) and open it in the browser. */
export function LinkActions({ title, url }: { title: string; url: string }) {
  const toast = useToast();

  const share = async () => {
    const outcome = await shareLink(title, url);
    if (outcome === 'copied') toast.success('Link copied.');
    else if (outcome === 'failed') toast.error('Could not copy the link.');
  };

  return (
    <>
      <IconButton label="Share link" onClick={() => void share()}>
        <Share2 size={20} />
      </IconButton>
      <IconButton
        label="Open in Azure DevOps"
        onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
      >
        <ExternalLink size={20} />
      </IconButton>
    </>
  );
}
