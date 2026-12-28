import { describe, expect, it } from 'vitest';
import { makePolicy } from '../testing';
import {
  blockingPolicies,
  checksHeadline,
  countPolicies,
  groupPolicies,
  hasPendingPolicies,
  policyPresentation,
} from './policies';

const mixed = [
  makePolicy({ id: 'ok', name: 'Build', status: 'approved' }),
  makePolicy({ id: 'opt-fail', name: 'Lint', status: 'rejected', isBlocking: false }),
  makePolicy({ id: 'req-fail', name: 'Tests', status: 'rejected' }),
  makePolicy({ id: 'run', name: 'Deploy', status: 'running' }),
  makePolicy({ id: 'na', name: 'Docs', status: 'notApplicable' }),
  makePolicy({ id: 'off', name: 'Disabled', status: 'rejected', isEnabled: false }),
  makePolicy({ id: 'broken', name: 'Service', status: 'broken', isBlocking: false }),
];

describe('groupPolicies', () => {
  it('puts failures first, then pending, passed and not applicable, dropping disabled policies', () => {
    const groups = groupPolicies(mixed);
    expect(groups.map((group) => group.key)).toEqual([
      'failed',
      'pending',
      'passed',
      'notApplicable',
    ]);
    expect(groups.flatMap((group) => group.policies.map((policy) => policy.id))).not.toContain(
      'off',
    );
  });

  it('lists required policies before optional ones within a group', () => {
    const failed = groupPolicies(mixed)[0];
    expect(failed?.policies.map((policy) => policy.id)).toEqual(['req-fail', 'opt-fail', 'broken']);
  });

  it('omits empty groups', () => {
    expect(groupPolicies([makePolicy()]).map((group) => group.key)).toEqual(['passed']);
    expect(groupPolicies([])).toEqual([]);
  });
});

describe('blocking and counting', () => {
  it('blocks only on enabled, required policies that have not passed', () => {
    expect(blockingPolicies(mixed).map((policy) => policy.id)).toEqual(['req-fail', 'run']);
    expect(blockingPolicies(undefined)).toEqual([]);
  });

  it('counts per group and the blockers', () => {
    expect(countPolicies(mixed)).toEqual({
      failed: 3,
      pending: 1,
      passed: 1,
      notApplicable: 1,
      blocking: 2,
    });
  });

  it('knows when something is still running', () => {
    expect(hasPendingPolicies(mixed)).toBe(true);
    expect(hasPendingPolicies([makePolicy()])).toBe(false);
    expect(hasPendingPolicies(undefined)).toBe(false);
  });
});

describe('presentation', () => {
  it('says a failed check failed and a running one is running, with a tone', () => {
    expect(policyPresentation('rejected')).toMatchObject({ label: 'Failed', tone: 'danger' });
    expect(policyPresentation('running')).toMatchObject({ label: 'Running', pulse: true });
  });

  it('headlines the worst state', () => {
    expect(checksHeadline(countPolicies(mixed)).label).toBe('3 checks need attention');
    expect(checksHeadline(countPolicies([makePolicy({ status: 'running' })])).tone).toBe('running');
    expect(checksHeadline(countPolicies([makePolicy()])).label).toBe('All checks passed');
    expect(checksHeadline(countPolicies([])).label).toBe('No checks apply');
  });
});
