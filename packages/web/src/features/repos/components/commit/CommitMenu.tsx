import { Copy, EllipsisVertical, ExternalLink, MessageSquareText } from 'lucide-react';
import { useState } from 'react';
import type { CommitSummary } from '@pocket/shared';
import { IconButton } from '@/ui';
import { useCopy } from '../../hooks/useCopy';
import { openExternal } from '../../lib/external';
import { ActionSheet, type SheetAction } from '../ActionSheet';

/** Top bar "more" button of the commit page. */
export function CommitMenu({ commit }: { commit: CommitSummary }) {
  const [open, setOpen] = useState(false);
  const copy = useCopy();

  const actions: SheetAction[] = [
    {
      key: 'id',
      label: 'Copy commit id',
      description: commit.id,
      icon: <Copy size={18} />,
      onSelect: () => copy(commit.id, 'Commit id copied'),
    },
    {
      key: 'message',
      label: 'Copy message',
      icon: <MessageSquareText size={18} />,
      onSelect: () => copy(commit.message.trim(), 'Message copied'),
    },
    {
      key: 'ado',
      label: 'Open in Azure DevOps',
      icon: <ExternalLink size={18} />,
      onSelect: () => openExternal(commit.webUrl),
    },
  ];

  return (
    <>
      <IconButton label="Commit actions" onClick={() => setOpen(true)}>
        <EllipsisVertical size={22} />
      </IconButton>
      <ActionSheet open={open} onClose={() => setOpen(false)} title="Commit" actions={actions} />
    </>
  );
}
