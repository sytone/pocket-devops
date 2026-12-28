import { FolderTree } from 'lucide-react';
import type { CommitDetail } from '@pocket/shared';
import { fileUrl, repoUrl } from '../../lib/urls';
import type { RefSelection } from '../../lib/version';
import { ActionLink } from '../ActionLink';
import { ChangedFiles } from '../ChangedFiles';
import { CommitDiffPanel } from '../DiffPanels';
import { CommitFacts } from './CommitFacts';
import { CommitMessage } from './CommitMessage';
import { ParentRows } from './ParentRows';
import styles from './CommitDetailView.module.css';

/** Everything on the commit screen below the top bar. */
export function CommitDetailView({ repo, commit }: { repo: string; commit: CommitDetail }) {
  const here: RefSelection = { kind: 'commit', name: commit.id };
  return (
    <>
      <CommitMessage message={commit.message} title={commit.title} />
      <CommitFacts commit={commit} />
      <ParentRows repo={repo} parents={commit.parents} />
      <div className={styles.browse}>
        <ActionLink to={repoUrl(repo, { ref: here })} icon={<FolderTree size={18} />}>
          Browse files at this commit
        </ActionLink>
      </div>
      <ChangedFiles
        key={commit.id}
        changes={commit.changes}
        truncated={commit.changesTruncated}
        webUrl={commit.webUrl}
        fileHref={(change) => fileUrl(repo, change.path, { ref: here })}
        renderDiff={(change, onLoaded) => (
          <CommitDiffPanel
            repo={repo}
            commitId={commit.id}
            path={change.path}
            onLoaded={onLoaded}
          />
        )}
      />
    </>
  );
}
