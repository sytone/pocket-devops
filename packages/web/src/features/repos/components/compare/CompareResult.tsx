import type { BranchComparison } from '@pocket/shared';
import { fileUrl } from '../../lib/urls';
import type { RefSelection } from '../../lib/version';
import { ChangedFiles } from '../ChangedFiles';
import { CompareDiffPanel } from '../DiffPanels';
import { CompareSummary } from './CompareSummary';

interface CompareResultProps {
  repo: string;
  comparison: BranchComparison;
  target: RefSelection;
}

/** Summary and changed files of a loaded comparison; the base and target are the ones the server resolved. */
export function CompareResult({ repo, comparison, target }: CompareResultProps) {
  const { base, target: targetName } = comparison;
  return (
    <>
      <CompareSummary comparison={comparison} base={base} target={targetName} />
      <ChangedFiles
        key={`${base}...${targetName}`}
        changes={comparison.changes}
        truncated={comparison.changesTruncated}
        fileHref={(change) => fileUrl(repo, change.path, { ref: target })}
        renderDiff={(change, onLoaded) => (
          <CompareDiffPanel
            repo={repo}
            base={base}
            target={targetName}
            path={change.path}
            onLoaded={onLoaded}
          />
        )}
      />
    </>
  );
}
