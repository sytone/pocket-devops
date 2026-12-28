import {
  Ban,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleQuestionMark,
  CircleSlash,
  CircleX,
  Clock,
  type LucideIcon,
} from 'lucide-react';
import type { RunStatus, Tone } from '@pocket/shared';

/** Run statuses plus the two extra states a timeline node can be in. */
export type NodeStatus = RunStatus | 'pending' | 'skipped';

export interface StatusPresentation {
  label: string;
  /** Fits a compact badge ("Partial"). */
  shortLabel: string;
  tone: Tone;
  icon: LucideIcon;
  /** Work is in progress: animate gently. */
  pulse: boolean;
  /** Not interesting right now (skipped, pending): render quieter. */
  muted: boolean;
}

const PRESENTATION: Record<NodeStatus, StatusPresentation> = {
  queued: {
    label: 'Queued',
    shortLabel: 'Queued',
    tone: 'neutral',
    icon: Clock,
    pulse: false,
    muted: false,
  },
  running: {
    label: 'Running',
    shortLabel: 'Running',
    tone: 'running',
    icon: CircleDot,
    pulse: true,
    muted: false,
  },
  canceling: {
    label: 'Canceling',
    shortLabel: 'Canceling',
    tone: 'warning',
    icon: Ban,
    pulse: true,
    muted: false,
  },
  succeeded: {
    label: 'Succeeded',
    shortLabel: 'Succeeded',
    tone: 'success',
    icon: CircleCheck,
    pulse: false,
    muted: false,
  },
  partiallySucceeded: {
    label: 'Partially succeeded',
    shortLabel: 'Partial',
    tone: 'warning',
    icon: CircleAlert,
    pulse: false,
    muted: false,
  },
  failed: {
    label: 'Failed',
    shortLabel: 'Failed',
    tone: 'danger',
    icon: CircleX,
    pulse: false,
    muted: false,
  },
  canceled: {
    label: 'Canceled',
    shortLabel: 'Canceled',
    tone: 'neutral',
    icon: Ban,
    pulse: false,
    muted: false,
  },
  unknown: {
    label: 'Unknown',
    shortLabel: 'Unknown',
    tone: 'neutral',
    icon: CircleQuestionMark,
    pulse: false,
    muted: true,
  },
  pending: {
    label: 'Pending',
    shortLabel: 'Pending',
    tone: 'neutral',
    icon: CircleDashed,
    pulse: false,
    muted: true,
  },
  skipped: {
    label: 'Skipped',
    shortLabel: 'Skipped',
    tone: 'neutral',
    icon: CircleSlash,
    pulse: false,
    muted: true,
  },
};

/** Label, tone and icon for a run or timeline status. Unrecognised values read as "Unknown". */
export function statusPresentation(status: NodeStatus | undefined): StatusPresentation {
  return (status && PRESENTATION[status]) ?? PRESENTATION.unknown;
}

/** The run is still going (or about to), so its data changes under us. */
export const isActiveStatus = (status: NodeStatus | undefined): boolean =>
  status === 'queued' || status === 'running' || status === 'canceling';

export const isFailedStatus = (status: NodeStatus | undefined): boolean => status === 'failed';

/** Needs attention: failed, or finished with issues. */
export const isProblemStatus = (status: NodeStatus | undefined): boolean =>
  status === 'failed' || status === 'partiallySucceeded';
