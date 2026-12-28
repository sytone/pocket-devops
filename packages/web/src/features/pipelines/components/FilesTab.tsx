import { Package } from 'lucide-react';
import { EmptyState, ErrorState, ListSkeleton } from '@/ui';
import { useArtifacts } from '../api';
import { ArtifactCard } from './ArtifactCard';
import styles from './FilesTab.module.css';

/** Artifacts published by the run. */
export function FilesTab({ runId, active }: { runId: number; active: boolean }) {
  const artifacts = useArtifacts(runId, active);
  if (artifacts.isPending) return <ListSkeleton rows={2} />;
  if (!artifacts.data)
    return <ErrorState error={artifacts.error} onRetry={() => void artifacts.refetch()} />;
  if (artifacts.data.length === 0) {
    return (
      <EmptyState
        icon={<Package size={28} />}
        title="No artifacts"
        description={
          active
            ? 'Artifacts appear here once the run publishes them.'
            : 'This run did not publish any artifacts.'
        }
      />
    );
  }
  return (
    <ul className={styles.list}>
      {artifacts.data.map((artifact) => (
        <ArtifactCard key={artifact.id} runId={runId} artifact={artifact} />
      ))}
    </ul>
  );
}
