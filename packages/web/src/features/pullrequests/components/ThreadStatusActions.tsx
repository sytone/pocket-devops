import { useMemo, useState } from 'react';
import { Check, ChevronDown, RotateCcw } from 'lucide-react';
import type { PullRequestThread } from '@pocket/shared';
import { Button, PickerSheet, type PickerOption } from '@/ui';
import { useSetThreadStatus } from '../mutations';
import { THREAD_STATUS_CHOICES, quickThreadAction } from '../model/threads';

type ChoiceValue = (typeof THREAD_STATUS_CHOICES)[number]['value'];

const OPTIONS: readonly PickerOption<ChoiceValue>[] = THREAD_STATUS_CHOICES.map(
  ({ value, label, description }) => ({
    value,
    label,
    description,
  }),
);

/** Resolve / reactivate in one tap, with the full list of statuses a tap away. */
export function ThreadStatusActions({ prId, thread }: { prId: number; thread: PullRequestThread }) {
  const [picking, setPicking] = useState(false);
  const setStatus = useSetThreadStatus(prId);
  const quick = useMemo(() => quickThreadAction(thread.status), [thread.status]);
  const reopen = quick.status === 'active';

  return (
    <>
      <Button
        size="sm"
        variant={reopen ? 'secondary' : 'success'}
        icon={reopen ? <RotateCcw size={16} /> : <Check size={16} />}
        loading={setStatus.isPending}
        onClick={() => setStatus.mutate({ threadId: thread.id, status: quick.status })}
      >
        {quick.label}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        icon={<ChevronDown size={16} />}
        onClick={() => setPicking(true)}
      >
        Status
      </Button>
      <PickerSheet
        open={picking}
        title="Set thread status"
        options={OPTIONS}
        value={
          OPTIONS.some((option) => option.value === thread.status)
            ? (thread.status as ChoiceValue)
            : undefined
        }
        onSelect={(status) => setStatus.mutate({ threadId: thread.id, status })}
        onClose={() => setPicking(false)}
      />
    </>
  );
}
