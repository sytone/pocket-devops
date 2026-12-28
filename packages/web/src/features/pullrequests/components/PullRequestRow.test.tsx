import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { avery, makePullRequest, makeReviewer, renderWithApp } from '../testing';
import { PullRequestRow } from './PullRequestRow';

describe('PullRequestRow', () => {
  it('links to the pull request and shows its identity, branches and author in text', () => {
    renderWithApp(
      <PullRequestRow pr={makePullRequest({ sourceBranch: 'refs/heads/users/avery/rounding' })} />,
    );

    expect(screen.getByRole('link')).toHaveAttribute('href', '/code/pr/4321');
    expect(screen.getByText('!4321')).toBeInTheDocument();
    expect(screen.getByText('Fix rounding in the price calculator')).toBeInTheDocument();
    expect(screen.getByText('StorefrontService')).toBeInTheDocument();
    expect(screen.getByText('users/avery/rounding')).toBeInTheDocument();
    expect(screen.getByText('main')).toBeInTheDocument();
    expect(screen.getByText(avery.displayName)).toBeInTheDocument();
  });

  it.each([
    ['active', {}, 'Active'],
    ['draft', { isDraft: true }, 'Draft'],
    ['completed', { status: 'completed', closedDate: '2026-03-02T00:00:00Z' }, 'Completed'],
    ['abandoned', { status: 'abandoned' }, 'Abandoned'],
  ] as const)('states a %s pull request in words', (_name, overrides, label) => {
    renderWithApp(<PullRequestRow pr={makePullRequest({ ...overrides })} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('summarises the review and hints at conflicts and auto-complete on open pull requests', () => {
    renderWithApp(
      <PullRequestRow
        pr={makePullRequest({
          mergeStatus: 'conflicts',
          hasAutoComplete: true,
          reviewers: [makeReviewer({ vote: 10 }), makeReviewer({ vote: 0 })],
        })}
      />,
    );
    expect(screen.getByText('1 of 2 approved')).toBeInTheDocument();
    expect(screen.getByText('Merge conflicts')).toBeInTheDocument();
    expect(screen.getByText('Auto-complete on')).toBeInTheDocument();
  });

  it('keeps hints off closed pull requests', () => {
    renderWithApp(
      <PullRequestRow
        pr={makePullRequest({
          status: 'completed',
          mergeStatus: 'conflicts',
          hasAutoComplete: true,
        })}
      />,
    );
    expect(screen.queryByText('Merge conflicts')).toBeNull();
    expect(screen.queryByText('Auto-complete on')).toBeNull();
  });
});
