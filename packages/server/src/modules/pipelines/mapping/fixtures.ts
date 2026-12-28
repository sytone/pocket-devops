import { WebLinks } from '../../../core/http/web-links';
import type { RawBuild } from '../raw-types';

export const links = new WebLinks('contoso');

/** A finished, successful CI build; override only what a test is about. */
export const build = (overrides: Partial<RawBuild> = {}): RawBuild => ({
  id: 10,
  buildNumber: '20260101.1',
  status: 'completed',
  result: 'succeeded',
  reason: 'individualCI',
  sourceBranch: 'refs/heads/main',
  queueTime: '2026-01-01T10:00:00Z',
  startTime: '2026-01-01T10:01:00Z',
  finishTime: '2026-01-01T10:06:30Z',
  definition: { id: 7, name: 'CI', path: '\\Storefront' },
  ...overrides,
});
