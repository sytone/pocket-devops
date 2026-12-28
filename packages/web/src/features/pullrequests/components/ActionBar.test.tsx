import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PolicyEvaluation, PullRequestDetail } from '@pocket/shared';
import * as apiClient from '@/api/client';
import { actionAvailability } from '../model/actions';
import { makeDetail, makePolicy, renderWithApp } from '../testing';
import { ActionBar } from './ActionBar';

vi.mock('@/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof apiClient>();
  return { ...actual, api: { ...actual.api, post: vi.fn() } };
});

function renderBar(pr: PullRequestDetail, policies?: PolicyEvaluation[]) {
  return renderWithApp(<ActionBar pr={pr} availability={actionAvailability(pr, policies)} />);
}

describe('ActionBar', () => {
  beforeEach(() => {
    vi.mocked(apiClient.api.post).mockImplementation(async () => makeDetail());
  });

  it('puts vote, the next step and a menu within reach on an active pull request', () => {
    renderBar(makeDetail());
    expect(screen.getByRole('button', { name: 'Vote on this pull request' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Complete' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More actions' })).toBeInTheDocument();
  });

  it('shows the current vote in words and offers publish first on a draft', () => {
    renderBar(makeDetail({ isDraft: true, myVote: 5 }));
    expect(
      screen.getByRole('button', { name: /Your vote: Approved with suggestions/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Complete' })).toBeNull();
  });

  it('sends the chosen vote', async () => {
    const user = userEvent.setup();
    renderBar(makeDetail());

    await user.click(screen.getByRole('button', { name: 'Vote on this pull request' }));
    await user.click(screen.getByRole('radio', { name: /Wait for author/ }));
    await user.click(screen.getByRole('button', { name: 'Wait for author' }));

    await waitFor(() =>
      expect(apiClient.api.post).toHaveBeenCalledWith('/api/pullrequests/4321/vote', {
        vote: -5,
      }),
    );
  });

  it('explains why completing is blocked and will not submit', async () => {
    const user = userEvent.setup();
    renderBar(makeDetail({ mergeStatus: 'conflicts' }));

    await user.click(screen.getByRole('button', { name: 'Complete' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/merge conflicts/i);
    const confirm = screen.getByRole('button', { name: 'Complete merge' });
    expect(confirm).toBeDisabled();
    await user.click(confirm);
    expect(apiClient.api.post).not.toHaveBeenCalled();
  });

  it('completes with the chosen options', async () => {
    const user = userEvent.setup();
    renderBar(makeDetail(), [makePolicy()]);

    await user.click(screen.getByRole('button', { name: 'Complete' }));
    await user.selectOptions(screen.getByLabelText('Merge type'), 'squash');
    await user.click(screen.getByRole('switch', { name: /Delete source branch/ }));
    await user.click(screen.getByRole('button', { name: 'Complete merge' }));

    await waitFor(() =>
      expect(apiClient.api.post).toHaveBeenCalledWith('/api/pullrequests/4321/actions', {
        action: 'complete',
        mergeStrategy: 'squash',
        deleteSourceBranch: true,
        transitionWorkItems: true,
      }),
    );
  });

  it('asks before abandoning', async () => {
    const user = userEvent.setup();
    renderBar(makeDetail());

    await user.click(screen.getByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('button', { name: /Abandon/ }));
    expect(screen.getByText('Abandon this pull request?')).toBeInTheDocument();
    expect(apiClient.api.post).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Abandon' }));
    await waitFor(() =>
      expect(apiClient.api.post).toHaveBeenCalledWith('/api/pullrequests/4321/actions', {
        action: 'abandon',
      }),
    );
  });
});
