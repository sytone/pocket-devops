import { Copy, EllipsisVertical, ExternalLink, KeyRound } from 'lucide-react';
import { useState } from 'react';
import type { RepoDetail } from '@pocket/shared';
import { IconButton } from '@/ui';
import { useCopy } from '../hooks/useCopy';
import { openExternal } from '../lib/external';
import { ActionSheet, type SheetAction } from './ActionSheet';

/** Top bar "more" button of the repository browser: clone addresses and the Azure DevOps page. */
export function RepoMenu({ repo }: { repo: RepoDetail }) {
  const [open, setOpen] = useState(false);
  const copy = useCopy();

  const actions: SheetAction[] = [
    {
      key: 'clone',
      label: 'Copy clone URL',
      description: repo.remoteUrl,
      icon: <Copy size={18} />,
      onSelect: () => copy(repo.remoteUrl, 'Clone URL copied'),
    },
    ...(repo.sshUrl
      ? [
          {
            key: 'ssh',
            label: 'Copy SSH URL',
            description: repo.sshUrl,
            icon: <KeyRound size={18} />,
            onSelect: () => copy(repo.sshUrl ?? '', 'SSH URL copied'),
          },
        ]
      : []),
    {
      key: 'ado',
      label: 'Open in Azure DevOps',
      icon: <ExternalLink size={18} />,
      onSelect: () => openExternal(repo.webUrl),
    },
  ];

  return (
    <>
      <IconButton label="Repository actions" onClick={() => setOpen(true)}>
        <EllipsisVertical size={22} />
      </IconButton>
      <ActionSheet open={open} onClose={() => setOpen(false)} title={repo.name} actions={actions} />
    </>
  );
}
