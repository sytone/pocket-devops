import { ChipRow, SearchField } from '@/ui';
import type { FilterPatch } from '../hooks/useListFilters';
import { ROLE_OPTIONS, STATUS_OPTIONS, type ListFilters } from '../model/filters';
import { RepoFilter } from './RepoFilter';
import styles from './PullRequestFilters.module.css';

interface PullRequestFiltersProps {
  filters: ListFilters;
  onChange: (patch: FilterPatch) => void;
}

/** Search, who it concerns, state, and repository: everything narrows the same list. */
export function PullRequestFilters({ filters, onChange }: PullRequestFiltersProps) {
  return (
    <div className={styles.filters}>
      <SearchField
        value={filters.q ?? ''}
        onChange={(q) => onChange({ q })}
        placeholder="Search title or number"
        label="Search pull requests"
      />
      <ChipRow
        options={ROLE_OPTIONS}
        value={filters.role}
        onChange={(role) => onChange({ role })}
        label="Show pull requests"
      />
      <ChipRow
        options={STATUS_OPTIONS}
        value={filters.status}
        onChange={(status) => onChange({ status })}
        label="Status"
      />
      <div className={styles.repo}>
        <RepoFilter value={filters.repo} onChange={(repo) => onChange({ repo })} />
      </div>
    </div>
  );
}
