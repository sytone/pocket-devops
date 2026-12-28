import { RefListTab } from './RefListTab';
import { BranchRow } from './BranchRow';

/** Branches with lazily loaded ahead/behind and last-commit details. */
export function BranchesTab({ repo, defaultBranch }: { repo: string; defaultBranch: string }) {
  return (
    <RefListTab
      repo={repo}
      kind="heads"
      noun={{ singular: 'branch', plural: 'branches' }}
      capNote="Showing the first 100 branches. Search to find a specific one."
      renderRow={(branch) => (
        <BranchRow
          key={branch.fullName}
          repo={repo}
          branch={branch}
          defaultBranch={defaultBranch}
        />
      )}
    />
  );
}
