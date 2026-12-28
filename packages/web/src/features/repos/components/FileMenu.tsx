import {
  Copy,
  Download,
  EllipsisVertical,
  ExternalLink,
  FileText,
  History,
  Link2,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { FileContent } from '@pocket/shared';
import { IconButton } from '@/ui';
import { useCopy } from '../hooks/useCopy';
import { openExternal, startDownload } from '../lib/external';
import { nameOf } from '../lib/paths';
import { rawFileUrl, repoUrl } from '../lib/urls';
import type { RefSelection } from '../lib/version';
import { ActionSheet, type SheetAction } from './ActionSheet';

interface FileMenuProps {
  repo: string;
  path: string;
  gitRef?: RefSelection;
  /** Not known until the file has loaded; actions that need it are left out until then. */
  file?: FileContent;
}

/** Top bar of the file viewer: a direct "History" button and a sheet with copy, raw and download actions. */
export function FileMenu({ repo, path, gitRef, file }: FileMenuProps) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const copy = useCopy();
  const rawHref = rawFileUrl(repo, path, gitRef);
  const relativePath = path.replace(/^\//, '');
  const copyableText =
    file && !file.truncated && file.content !== undefined ? file.content : undefined;

  const actions: SheetAction[] = [
    {
      key: 'path',
      label: 'Copy path',
      description: relativePath,
      icon: <Link2 size={18} />,
      onSelect: () => copy(relativePath, 'Path copied'),
    },
    ...(copyableText !== undefined
      ? [
          {
            key: 'text',
            label: 'Copy file contents',
            icon: <Copy size={18} />,
            onSelect: () => copy(copyableText, 'File copied'),
          },
        ]
      : []),
    {
      key: 'raw',
      label: 'Open raw file',
      icon: <FileText size={18} />,
      onSelect: () => openExternal(rawHref),
    },
    {
      key: 'download',
      label: 'Download',
      icon: <Download size={18} />,
      onSelect: () => startDownload(rawFileUrl(repo, path, gitRef, true), nameOf(path)),
    },
    ...(file?.webUrl
      ? [
          {
            key: 'ado',
            label: 'Open in Azure DevOps',
            icon: <ExternalLink size={18} />,
            onSelect: () => openExternal(file.webUrl),
          },
        ]
      : []),
  ];

  return (
    <>
      <IconButton
        label="History of this file"
        onClick={() => navigate(repoUrl(repo, { tab: 'commits', ref: gitRef, path }))}
      >
        <History size={22} />
      </IconButton>
      <IconButton label="File actions" onClick={() => setOpen(true)}>
        <EllipsisVertical size={22} />
      </IconButton>
      <ActionSheet
        open={open}
        onClose={() => setOpen(false)}
        title={nameOf(path)}
        actions={actions}
      />
    </>
  );
}
