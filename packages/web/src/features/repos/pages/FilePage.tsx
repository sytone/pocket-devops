import { useParams, useSearchParams } from 'react-router';
import { EmptyState, Screen } from '@/ui';
import { useFile, useRefreshRepo } from '../api';
import { FileMenu } from '../components/FileMenu';
import { FileError } from '../components/viewer/FileError';
import { FileSkeleton } from '../components/viewer/FileSkeleton';
import { FileViewer } from '../components/viewer/FileViewer';
import { useBack } from '../hooks/useBack';
import { isRoot, nameOf, normalizePath, parentPath, ROOT } from '../lib/paths';
import { parseLine, repoUrl } from '../lib/urls';
import { parseRef, refLabel } from '../lib/version';
import styles from './FilePage.module.css';

/** /code/repos/:repo/file?path=&ref=&line= — one file, shown the way its kind deserves. */
export default function FilePage() {
  const { repo = '' } = useParams();
  const [params] = useSearchParams();
  const path = normalizePath(params.get('path'));
  const gitRef = parseRef(params.get('ref'));
  const line = parseLine(params.get('line'));
  const hasPath = !isRoot(path);
  const dir = parentPath(path);

  const file = useFile({ repo, ref: gitRef, path, enabled: hasPath });
  const refresh = useRefreshRepo(repo);
  const back = useBack(repoUrl(repo, { ref: gitRef, path: dir }));

  const location = [dir === ROOT ? repo : dir.slice(1), gitRef ? refLabel(gitRef) : undefined]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen
      bleed
      back={back}
      title={hasPath ? nameOf(path) : 'File'}
      subtitle={hasPath ? location : undefined}
      actions={
        hasPath ? <FileMenu repo={repo} path={path} gitRef={gitRef} file={file.data} /> : undefined
      }
      onRefresh={refresh}
    >
      {!hasPath ? (
        <div className={styles.pad}>
          <EmptyState
            title="No file chosen"
            description="Open a file from the repository to see it here."
          />
        </div>
      ) : file.data ? (
        <FileViewer
          key={`${file.data.objectId}:${file.data.path}`}
          repo={repo}
          gitRef={gitRef}
          file={file.data}
          line={line}
        />
      ) : file.isError ? (
        <div className={styles.pad}>
          <FileError
            error={file.error}
            repo={repo}
            path={path}
            gitRef={gitRef}
            onRetry={() => void file.refetch()}
          />
        </div>
      ) : (
        <FileSkeleton />
      )}
    </Screen>
  );
}
