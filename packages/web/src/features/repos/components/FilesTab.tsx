import { FolderOpen } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { ApiError } from '@/api/client';
import { Button, EmptyState, ErrorState, ListSkeleton } from '@/ui';
import { useTree } from '../api';
import { findReadme, isRoot, ROOT } from '../lib/paths';
import { fileUrl } from '../lib/urls';
import type { RefSelection } from '../lib/version';
import { Breadcrumbs } from './Breadcrumbs';
import { ReadmeCard } from './ReadmeCard';
import { TreeList } from './TreeList';
import styles from './FilesTab.module.css';

interface FilesTabProps {
  repo: string;
  repoName: string;
  gitRef?: RefSelection;
  /** Folder being browsed, repo-rooted. */
  path: string;
  onPathChange: (path: string) => void;
}

/** Files tab: path bar, folder listing and the folder's README. */
export function FilesTab({ repo, repoName, gitRef, path, onPathChange }: FilesTabProps) {
  const tree = useTree({ repo, ref: gitRef, path });
  const entries = tree.data;
  const readme = useMemo(() => (entries ? findReadme(entries) : undefined), [entries]);

  return (
    <div className={styles.root}>
      <Breadcrumbs repoName={repoName} path={path} onNavigate={onPathChange} />
      {tree.isPending ? (
        <ListSkeleton rows={8} />
      ) : tree.isError && !entries ? (
        <TreeError
          error={tree.error}
          onRetry={() => void tree.refetch()}
          onRoot={() => onPathChange(ROOT)}
          atRoot={isRoot(path)}
        />
      ) : entries && entries.length === 0 ? (
        <EmptyFolder repo={repo} gitRef={gitRef} path={path} onRoot={() => onPathChange(ROOT)} />
      ) : (
        entries && (
          <>
            <TreeList
              key={`${path}|${gitRef?.kind}|${gitRef?.name}`}
              repo={repo}
              gitRef={gitRef}
              entries={entries}
            />
            {readme && (
              <ReadmeCard
                repo={repo}
                gitRef={gitRef}
                dir={path}
                readme={readme}
                siblings={entries}
              />
            )}
          </>
        )
      )}
    </div>
  );
}

interface TreeErrorProps {
  error: unknown;
  onRetry: () => void;
  onRoot: () => void;
  atRoot: boolean;
}

function TreeError({ error, onRetry, onRoot, atRoot }: TreeErrorProps) {
  if (error instanceof ApiError && error.isNotFound && !atRoot) {
    return (
      <EmptyState
        icon={<FolderOpen size={26} />}
        title="Folder not found"
        description="It does not exist on this branch, tag or commit."
        action={
          <Button variant="secondary" size="sm" onClick={onRoot}>
            Go to the top folder
          </Button>
        }
      />
    );
  }
  return <ErrorState error={error} onRetry={onRetry} />;
}

interface EmptyFolderProps {
  repo: string;
  gitRef?: RefSelection;
  path: string;
  onRoot: () => void;
}

function EmptyFolder({ repo, gitRef, path, onRoot }: EmptyFolderProps) {
  const navigate = useNavigate();
  if (isRoot(path)) {
    return (
      <EmptyState
        icon={<FolderOpen size={26} />}
        title="This repository is empty"
        description="Push a first commit to see files here."
      />
    );
  }
  // The server answers "no entries" both for an empty folder and for a path that is a file.
  return (
    <EmptyState
      icon={<FolderOpen size={26} />}
      title="Nothing in this folder"
      description="It is empty, or this path is a file."
      action={
        <div className={styles.actions}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(fileUrl(repo, path, { ref: gitRef }), { replace: true })}
          >
            Open as a file
          </Button>
          <Button variant="ghost" size="sm" onClick={onRoot}>
            Go to the top folder
          </Button>
        </div>
      }
    />
  );
}
