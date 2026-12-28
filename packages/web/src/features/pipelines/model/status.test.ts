import { describe, expect, it } from 'vitest';
import { isActiveStatus, isProblemStatus, statusPresentation } from './status';

describe('statusPresentation', () => {
  it('gives every run status a label, tone and icon', () => {
    for (const status of [
      'queued',
      'running',
      'canceling',
      'succeeded',
      'partiallySucceeded',
      'failed',
      'canceled',
      'unknown',
    ] as const) {
      const p = statusPresentation(status);
      expect(p.label).not.toBe('');
      expect(p.icon).toBeTruthy();
    }
  });

  it('maps outcomes to the right tones', () => {
    expect(statusPresentation('succeeded').tone).toBe('success');
    expect(statusPresentation('failed').tone).toBe('danger');
    expect(statusPresentation('partiallySucceeded')).toMatchObject({
      tone: 'warning',
      shortLabel: 'Partial',
    });
    expect(statusPresentation('running')).toMatchObject({ tone: 'running', pulse: true });
    expect(statusPresentation('canceled').tone).toBe('neutral');
  });

  it('mutes skipped and pending steps', () => {
    expect(statusPresentation('skipped')).toMatchObject({ label: 'Skipped', muted: true });
    expect(statusPresentation('pending')).toMatchObject({ label: 'Pending', muted: true });
  });

  it('falls back to unknown for unrecognised values', () => {
    expect(statusPresentation(undefined).label).toBe('Unknown');
    expect(statusPresentation('mystery' as never).label).toBe('Unknown');
  });
});

describe('status predicates', () => {
  it('treats queued, running and canceling as active', () => {
    expect(['queued', 'running', 'canceling'].every((s) => isActiveStatus(s as never))).toBe(true);
    expect(isActiveStatus('succeeded')).toBe(false);
    expect(isActiveStatus('pending')).toBe(false);
  });

  it('flags failures and partial successes as problems', () => {
    expect(isProblemStatus('failed')).toBe(true);
    expect(isProblemStatus('partiallySucceeded')).toBe(true);
    expect(isProblemStatus('succeeded')).toBe(false);
  });
});
