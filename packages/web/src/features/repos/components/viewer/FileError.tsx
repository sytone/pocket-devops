import { FolderOpen, FileX } from 'lucide-react';
import { ApiError } from '@/api/client';
import { EmptyState, ErrorState } from '@/ui';
import { refLabel, type RefSelection } from '../../lib/version';
import { repoUrl } from '../../lib/urls';
import { ActionLink } from '../ActionLink';

interface FileErrorProps {
  error: unknown;
  repo: string;
  path: string;
  gitRef?: RefSelection;
  onRetry: () => void;
}

/** Turns the failures a file request can have into something a person can act on. */
export function FileError({ error, repo, path, gitRef, onRetry }: FileErrorProps) {
  const status = error instanceof ApiError ? error.status : undefined;

  if (status === 404) {
    return (
      <EmptyState
        icon={<FileX size={26} />}
        title="File not found"
        description={`${path} does not exist at ${refLabel(gitRef, 'the default branch')}.`}
        action={
          <ActionLink to={repoUrl(repo, { ref: gitRef })} icon={<FolderOpen size={18} />}>
            Browse the repository
          </ActionLink>
        }
      />
    );
  }
  if (status === 400 && error instanceof Error && /folder/i.test(error.message)) {
    return (
      <EmptyState
        icon={<FolderOpen size={26} />}
        title="This is a folder"
        description={`${path} is a folder, not a file.`}
        action={
          <ActionLink to={repoUrl(repo, { ref: gitRef, path })} icon={<FolderOpen size={18} />}>
            Open folder
          </ActionLink>
        }
      />
    );
  }
  return <ErrorState error={error} onRetry={onRetry} />;
}
