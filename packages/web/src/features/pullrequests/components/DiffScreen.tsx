import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { DiffLine, FileChange, PullRequestThread } from '@pocket/shared';
import { QueryView, Skeleton } from '@/ui';
import { prefetchDiff, useFileDiff } from '../api';
import { commentTargetForLine } from '../model/anchors';
import { neighbours } from '../model/files';
import { samePath } from '../model/paths';
import { DiffContent } from './DiffContent';
import { DiffFooter } from './DiffFooter';
import { DiffHeader } from './DiffHeader';
import { FullScreenLayer } from './FullScreenLayer';
import { NewThreadSheet } from './NewThreadSheet';
import styles from './DiffScreen.module.css';

interface DiffScreenProps {
  prId: number;
  path: string;
  iteration?: number;
  /** Changed files in the order of the file list; drives previous/next. */
  files: readonly FileChange[];
  threads: readonly PullRequestThread[];
  focusThread?: number;
  onClose: () => void;
  onMove: (path: string) => void;
}

/** Where the open composer will post: a line (with the code for context) or the file as a whole. */
interface CommentDraft {
  line?: number;
  text?: string;
}

function DiffSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden>
      {Array.from({ length: 12 }, (_, index) => (
        <Skeleton key={index} height={20} width={`${55 + ((index * 17) % 40)}%`} />
      ))}
    </div>
  );
}

function CommentContext({ path, draft }: { path: string; draft: CommentDraft }) {
  return (
    <div className={styles.context}>
      <p className={styles.contextPath}>{path.replace(/^\/+/, '')}</p>
      {draft.text !== undefined && (
        <code className={styles.contextCode}>{draft.text.trim() || '(blank line)'}</code>
      )}
    </div>
  );
}

/** Full-screen reading view for one file: diff, its comment threads, previous/next and commenting. */
export function DiffScreen({
  prId,
  path,
  iteration,
  files,
  threads,
  focusThread,
  onClose,
  onMove,
}: DiffScreenProps) {
  const client = useQueryClient();
  const query = useFileDiff(prId, path, iteration);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<CommentDraft | null>(null);

  const position = neighbours(files, path);
  const change = files.find((file) => samePath(file.path, path));
  const previousPath = position?.previous?.path;
  const nextPath = position?.next?.path;

  useEffect(() => {
    if (nextPath) prefetchDiff(client, prId, nextPath, iteration);
    if (previousPath) prefetchDiff(client, prId, previousPath, iteration);
  }, [client, prId, iteration, nextPath, previousPath]);

  useEffect(() => {
    if (focusThread === undefined) bodyRef.current?.scrollTo?.({ top: 0 });
  }, [path, focusThread]);

  const commentOnLine = useCallback((line: DiffLine) => {
    const target = commentTargetForLine(line);
    if (target) setDraft({ line: target.line, text: line.text });
  }, []);

  const target =
    draft?.line === undefined
      ? { filePath: path }
      : { filePath: path, line: draft.line, side: 'right' as const };

  return (
    <FullScreenLayer
      label={`Changes in ${path}`}
      onClose={onClose}
      bodyRef={bodyRef}
      header={<DiffHeader path={path} change={change} position={position} onClose={onClose} />}
      footer={
        <DiffFooter neighbours={position} onMove={onMove} onCommentOnFile={() => setDraft({})} />
      }
    >
      <QueryView query={query} skeleton={<DiffSkeleton />}>
        {(diff) => (
          <DiffContent
            prId={prId}
            diff={diff}
            threads={threads}
            focusThread={focusThread}
            onCommentLine={commentOnLine}
          />
        )}
      </QueryView>
      <NewThreadSheet
        open={draft !== null}
        onClose={() => setDraft(null)}
        title={draft?.line === undefined ? 'Comment on file' : `Comment on line ${draft.line}`}
        context={draft ? <CommentContext path={path} draft={draft} /> : null}
        prId={prId}
        target={target}
      />
    </FullScreenLayer>
  );
}
