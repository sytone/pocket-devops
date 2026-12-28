import {
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Hammer,
  Link2,
  Paperclip,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { WorkItemRelation, WorkItemRelationKind } from '@pocket/shared';
import { ListRow } from '@/ui';
import { linkTarget, relationComment } from '../model/relations';
import styles from './LinkRow.module.css';

const ICON_SIZE = 18;

const ICONS: Partial<Record<WorkItemRelationKind, ReactNode>> = {
  pullRequest: <GitPullRequest size={ICON_SIZE} aria-hidden />,
  commit: <GitCommitHorizontal size={ICON_SIZE} aria-hidden />,
  build: <Hammer size={ICON_SIZE} aria-hidden />,
  branch: <GitBranch size={ICON_SIZE} aria-hidden />,
  hyperlink: <Link2 size={ICON_SIZE} aria-hidden />,
  attachment: <Paperclip size={ICON_SIZE} aria-hidden />,
};

/** A link to something that is not a resolved work item: a pull request, commit, build, branch, address. */
export function LinkRow({ relation }: { relation: WorkItemRelation }) {
  const target = linkTarget(relation);
  const comment = relationComment(relation);
  return (
    <ListRow
      leading={
        <span className={styles.icon}>
          {ICONS[relation.kind] ?? <Link2 size={ICON_SIZE} aria-hidden />}
        </span>
      }
      title={target.title}
      subtitle={target.subtitle}
      meta={comment}
      to={target.to}
      href={target.href}
      wrap
    />
  );
}
