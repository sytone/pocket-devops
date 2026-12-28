import { Play } from 'lucide-react';
import type { PipelineSummary } from '@pocket/shared';
import { Button, Field, FieldGrid, Group } from '@/ui';
import { blockedReason, folderLabel, pausedNotice } from '../model/pipelines';
import { Notice } from './Notice';
import { PipelineBadges } from './PipelineRow';
import styles from './PipelineHeader.module.css';

/** What a pipeline is (folder, repository, branch, YAML file) and the main action: run it. */
export function PipelineHeader({
  pipeline,
  onRun,
}: {
  pipeline: PipelineSummary;
  onRun: () => void;
}) {
  const blocked = blockedReason(pipeline);
  const paused = pausedNotice(pipeline);
  return (
    <section className={styles.header} aria-label="Pipeline details">
      <div className={styles.badges}>
        <PipelineBadges pipeline={pipeline} />
      </div>
      <Group>
        <FieldGrid>
          <Field label="Folder">{folderLabel(pipeline.folder) || 'Root'}</Field>
          {pipeline.repo && <Field label="Repository">{pipeline.repo.name}</Field>}
          {pipeline.defaultBranch && (
            <Field label="Default branch">
              <span className="mono">{pipeline.defaultBranch}</span>
            </Field>
          )}
          {pipeline.yamlPath && (
            <Field label="YAML file">
              <span className="mono">{pipeline.yamlPath}</span>
            </Field>
          )}
        </FieldGrid>
      </Group>
      {blocked && <Notice tone="danger">{blocked}</Notice>}
      {paused && (
        <Notice tone="warning" title="Paused">
          {paused}
        </Notice>
      )}
      <Button
        variant="primary"
        block
        icon={<Play size={18} />}
        disabled={Boolean(blocked)}
        onClick={onRun}
      >
        Run pipeline
      </Button>
    </section>
  );
}
