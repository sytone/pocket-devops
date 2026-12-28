import {
  Ban,
  GitMerge,
  GitPullRequestDraft,
  RotateCcw,
  Send,
  Zap,
  ZapOff,
  type LucideIcon,
} from 'lucide-react';
import type { ActionAvailabilities, PullRequestAction } from './actions';

export interface ActionMenuEntry {
  action: PullRequestAction;
  label: string;
  description: string;
  icon: LucideIcon;
  danger?: boolean;
}

export const ACTION_MENU: Record<PullRequestAction, ActionMenuEntry> = {
  complete: {
    action: 'complete',
    label: 'Complete…',
    description: 'Merge into the target branch now.',
    icon: GitMerge,
  },
  setAutoComplete: {
    action: 'setAutoComplete',
    label: 'Set auto-complete',
    description: 'Merge automatically once the checks pass.',
    icon: Zap,
  },
  cancelAutoComplete: {
    action: 'cancelAutoComplete',
    label: 'Cancel auto-complete',
    description: 'Stop it from merging automatically.',
    icon: ZapOff,
  },
  draft: {
    action: 'draft',
    label: 'Mark as draft',
    description: 'Hold it back from review and completion.',
    icon: GitPullRequestDraft,
  },
  publish: {
    action: 'publish',
    label: 'Publish',
    description: 'Take it out of draft and ask for review.',
    icon: Send,
  },
  reactivate: {
    action: 'reactivate',
    label: 'Reactivate',
    description: 'Open it again for review.',
    icon: RotateCcw,
  },
  abandon: {
    action: 'abandon',
    label: 'Abandon',
    description: 'Close it without merging.',
    icon: Ban,
    danger: true,
  },
};

/** Menu order: constructive actions first, the destructive one last. */
const MENU_ORDER: readonly PullRequestAction[] = [
  'complete',
  'setAutoComplete',
  'cancelAutoComplete',
  'publish',
  'draft',
  'reactivate',
  'abandon',
];

/** The one action that gets a button of its own in the bar: what the author most likely wants next. */
export function primaryAction(availability: ActionAvailabilities): PullRequestAction | undefined {
  if (availability.reactivate.visible) return 'reactivate';
  if (availability.publish.visible) return 'publish';
  if (availability.complete.visible) return 'complete';
  return undefined;
}

export interface MenuItem {
  entry: ActionMenuEntry;
  blockedReason?: string;
}

/** Everything the overflow menu offers: all visible actions except the one already in the bar. */
export function overflowItems(
  availability: ActionAvailabilities,
  primary: PullRequestAction | undefined,
): MenuItem[] {
  return MENU_ORDER.filter((action) => action !== primary && availability[action].visible).map(
    (action) => ({
      entry: ACTION_MENU[action],
      blockedReason: availability[action].blockedReason,
    }),
  );
}
