import { ConfirmSheet } from '@/ui';
import { ACTION_COPY, type PullRequestAction } from '../model/actions';
import { useAction } from '../mutations';

export type SimpleAction = Exclude<PullRequestAction, 'complete' | 'setAutoComplete'>;

export const isSimpleAction = (action: PullRequestAction): action is SimpleAction =>
  action !== 'complete' && action !== 'setAutoComplete';

interface ActionConfirmProps {
  prId: number;
  /** Undefined keeps the sheet closed. */
  action: SimpleAction | undefined;
  onClose: () => void;
}

/** Asks before any option-less action that changes the pull request (abandon, publish, ...). */
export function ActionConfirm({ prId, action, onClose }: ActionConfirmProps) {
  const mutation = useAction(prId);
  const copy = action ? ACTION_COPY[action] : undefined;
  if (!action || !copy) return null;

  const confirm = async () => {
    try {
      await mutation.mutateAsync({ action });
      onClose();
    } catch {
      // The mutation already showed the error; leave the sheet open to retry or cancel.
    }
  };

  return (
    <ConfirmSheet
      open
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.confirmLabel}
      danger={copy.danger}
      loading={mutation.isPending}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}
