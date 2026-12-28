import { useAreaTree, useIterationTree } from '../api';
import { TreePickerSheet } from './TreePickerSheet';
import type { EditorProps } from './types';

export function AreaEditor({ item, saver, onClose }: EditorProps) {
  const tree = useAreaTree();
  return (
    <TreePickerSheet
      title="Area"
      root={tree.data}
      loading={tree.isPending}
      error={tree.error}
      onRetry={() => void tree.refetch()}
      value={item.areaPath}
      onSelect={(areaPath) => void saver.save({ areaPath })}
      onClose={onClose}
    />
  );
}

export function IterationEditor({ item, saver, onClose }: EditorProps) {
  const tree = useIterationTree();
  return (
    <TreePickerSheet
      title="Iteration"
      root={tree.data}
      loading={tree.isPending}
      error={tree.error}
      onRetry={() => void tree.refetch()}
      value={item.iterationPath}
      onSelect={(iterationPath) => void saver.save({ iterationPath })}
      onClose={onClose}
    />
  );
}
